<?php

namespace App\Http\Controllers;

use App\Models\EducationalResource;
use App\Models\MeImpactEvent;
use App\Models\ParentChildMessage;
use App\Models\TrustedConnection;
use App\Services\ParentEducationCatalog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FamilyConnectController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        ParentEducationCatalog::ensureSeeded();

        // Fetch all active connections where current user is either the parent/companion or the child/primary user
        $connections = TrustedConnection::where('status', 'active')
            ->where(function ($q) use ($user) {
                $q->where('trusted_user_id', $user->id)
                  ->orWhere('primary_user_id', $user->id);
            })
            ->whereNotNull('trusted_user_id')
            ->with([
                'primaryUser:id,name,username,avatar,role',
                'trustedUser:id,name,username,avatar,role,gender',
            ])
            ->latest()
            ->get();

        $requestedId = (int) $request->query('connection', 0);
        $activeConnection = $requestedId > 0
            ? ($connections->firstWhere('id', $requestedId) ?? $connections->first())
            : $connections->first();

        // Mark incoming unread messages in the active thread as read
        if ($activeConnection) {
            ParentChildMessage::where('trusted_connection_id', $activeConnection->id)
                ->where('recipient_id', $user->id)
                ->whereNull('read_at')
                ->update(['read_at' => now()]);
        }

        // Summarize all threads for thread switcher pills
        $threads = $connections->map(function (TrustedConnection $conn) use ($user) {
            $isParentSide = (int) $conn->trusted_user_id === (int) $user->id;
            $partnerUser = $isParentSide ? $conn->primaryUser : $conn->trustedUser;
            $unreadCount = ParentChildMessage::where('trusted_connection_id', $conn->id)
                ->where('recipient_id', $user->id)
                ->whereNull('read_at')
                ->count();

            $pendingRequestsCount = ParentChildMessage::where('trusted_connection_id', $conn->id)
                ->where('message_type', 'support_request')
                ->where('request_status', 'pending')
                ->count();

            return [
                'connection_id' => $conn->id,
                'is_parent_side' => $isParentSide,
                'relationship' => $conn->relationship,
                'persona' => $conn->resolveParentPersona($conn->trustedUser),
                'partner_id' => $partnerUser?->id,
                'partner_name' => $partnerUser?->name ?: ($conn->contact_name ?: 'Family Member'),
                'unread_count' => $unreadCount,
                'pending_requests_count' => $pendingRequestsCount,
                'permissions' => $conn->normalizedPermissions($conn->trustedUser),
            ];
        })->values();

        $messages = collect();
        if ($activeConnection) {
            $messages = ParentChildMessage::where('trusted_connection_id', $activeConnection->id)
                ->with([
                    'sender:id,name',
                    'sharedResource:id,title,slug,summary,format,read_time_minutes,audience_persona',
                ])
                ->oldest()
                ->take(100)
                ->get()
                ->map(fn (ParentChildMessage $m) => [
                    'id' => $m->id,
                    'sender_id' => $m->sender_id,
                    'sender_name' => $m->sender?->name ?: 'Family Member',
                    'is_mine' => (int) $m->sender_id === (int) $user->id,
                    'message_type' => $m->message_type,
                    'request_category' => $m->request_category,
                    'request_status' => $m->request_status,
                    'body' => $m->body,
                    'shared_resource' => $m->sharedResource ? [
                        'id' => $m->sharedResource->id,
                        'title' => $m->sharedResource->title,
                        'slug' => $m->sharedResource->slug,
                        'summary' => $m->sharedResource->summary,
                        'format' => $m->sharedResource->format,
                        'read_time_minutes' => $m->sharedResource->read_time_minutes,
                    ] : null,
                    'read_at' => $m->read_at?->toIso8601String(),
                    'created_at_human' => $m->created_at?->diffForHumans() ?? 'Just now',
                    'created_time' => $m->created_at?->format('H:i') ?? '',
                ]);
        }

        // Curated educational resources that parents & daughters can share with 1 tap
        $shareableResources = EducationalResource::where('review_status', 'approved')
            ->orderByRaw("CASE WHEN audience_persona IN ('hygiene_guide', 'disposal_guide', 'mother_guardian', 'father_guardian') THEN 0 ELSE 1 END")
            ->latest()
            ->take(20)
            ->get(['id', 'title', 'slug', 'summary', 'format', 'audience_persona', 'read_time_minutes']);

        $activeThreadMeta = $activeConnection
            ? $threads->firstWhere('connection_id', $activeConnection->id)
            : null;

        return Inertia::render('FamilyConnect/Index', [
            'threads' => $threads,
            'activeThread' => $activeThreadMeta,
            'messages' => $messages,
            'shareableResources' => $shareableResources,
        ]);
    }

    public function send(Request $request)
    {
        $validated = $request->validate([
            'trusted_connection_id' => 'required|exists:trusted_connections,id',
            'message_type' => 'required|in:text,support_request,check_in,shared_resource,encouragement',
            'request_category' => 'nullable|in:pads_supplies,pain_comfort,school_emergency,talk_question,clinic_help',
            'shared_resource_id' => 'nullable|exists:educational_resources,id',
            'body' => 'nullable|string|max:1500',
        ]);

        $user = $request->user();
        $connection = TrustedConnection::where('id', $validated['trusted_connection_id'])
            ->where('status', 'active')
            ->firstOrFail();

        $isPrimary = (int) $connection->primary_user_id === (int) $user->id;
        $isTrusted = (int) $connection->trusted_user_id === (int) $user->id;

        if ((!$isPrimary && !$isTrusted) || !$connection->trusted_user_id) {
            abort(403, 'Unauthorized family connection.');
        }

        $recipientId = $isPrimary ? $connection->trusted_user_id : $connection->primary_user_id;

        $body = trim((string) ($validated['body'] ?? ''));
        if ($body === '' && !empty($validated['shared_resource_id'])) {
            $res = EducationalResource::find($validated['shared_resource_id']);
            $body = $res
                ? "Shared a helpful guide with you: \"{$res->title}\""
                : 'Shared an educational guide with you.';
        }

        if ($body === '') {
            return back()->withErrors(['body' => 'Please enter a message or select a quick support option.']);
        }

        ParentChildMessage::create([
            'trusted_connection_id' => $connection->id,
            'sender_id' => $user->id,
            'recipient_id' => $recipientId,
            'message_type' => $validated['message_type'],
            'request_category' => $validated['message_type'] === 'support_request'
                ? ($validated['request_category'] ?? 'pads_supplies')
                : null,
            'request_status' => $validated['message_type'] === 'support_request' ? 'pending' : null,
            'shared_resource_id' => $validated['shared_resource_id'] ?? null,
            'body' => $body,
        ]);

        MeImpactEvent::create([
            'event_type' => $validated['message_type'] === 'support_request'
                ? 'family_support_request_sent'
                : 'family_connect_message_sent',
            'province' => $user->province ?? 'Lusaka',
            'district' => $user->district ?? 'Lusaka',
            'anonymized_cohort' => 'Family-Connect',
            'metadata' => [
                'message_type' => $validated['message_type'],
                'relationship' => $connection->relationship,
            ],
            'created_at' => now(),
        ]);

        $flashMessage = match ($validated['message_type']) {
            'support_request' => 'Support request sent discreetly.',
            'shared_resource' => 'Educational guide shared in Family Connect!',
            'check_in' => 'Support check-in sent!',
            default => 'Message sent.',
        };

        return back()->with('success', $flashMessage);
    }

    public function updateRequestStatus(Request $request, ParentChildMessage $message)
    {
        $validated = $request->validate([
            'request_status' => 'required|in:acknowledged,fulfilled',
            'reply_note' => 'nullable|string|max:500',
        ]);

        $user = $request->user();
        $connection = $message->connection;

        if (
            !$connection
            || ((int) $connection->trusted_user_id !== (int) $user->id && (int) $connection->primary_user_id !== (int) $user->id)
        ) {
            abort(403);
        }

        $message->update([
            'request_status' => $validated['request_status'],
            'read_at' => $message->read_at ?? now(),
        ]);

        if (!empty(trim((string) ($validated['reply_note'] ?? '')))) {
            $recipientId = (int) $connection->trusted_user_id === (int) $user->id
                ? $connection->primary_user_id
                : $connection->trusted_user_id;

            ParentChildMessage::create([
                'trusted_connection_id' => $connection->id,
                'sender_id' => $user->id,
                'recipient_id' => $recipientId,
                'message_type' => 'encouragement',
                'body' => trim($validated['reply_note']),
            ]);
        }

        return back()->with('success', $validated['request_status'] === 'fulfilled'
            ? 'Marked as sorted!'
            : 'Support request acknowledged.');
    }
}
