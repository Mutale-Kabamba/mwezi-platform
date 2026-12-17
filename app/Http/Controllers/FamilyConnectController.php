<?php

namespace App\Http\Controllers;

use App\Models\EducationalResource;
use App\Models\MeImpactEvent;
use App\Models\ParentChildMessage;
use App\Models\TrustedConnection;
use App\Models\User;
use App\Services\ParentEducationCatalog;
use App\Services\PlatformGuardrailService;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class FamilyConnectController extends Controller
{
    private function touchPresence(int $userId): void
    {
        Cache::put("presence:user:{$userId}", now()->timestamp, now()->addSeconds(25));
        Cache::put("last_seen:user:{$userId}", now()->toIso8601String(), now()->addDays(7));
    }

    /**
     * @return array{online: bool, label: string}
     */
    private function resolvePresence(?int $partnerId): array
    {
        if (! $partnerId) {
            return ['online' => false, 'label' => 'Encrypted family chat'];
        }

        if (Cache::has("presence:user:{$partnerId}")) {
            return ['online' => true, 'label' => 'online'];
        }

        $lastSeenRaw = Cache::get("last_seen:user:{$partnerId}");
        if ($lastSeenRaw) {
            try {
                $dt = Carbon::parse($lastSeenRaw);
                if ($dt->isToday()) {
                    return ['online' => false, 'label' => 'last seen today at '.$dt->format('H:i')];
                }
                if ($dt->isYesterday()) {
                    return ['online' => false, 'label' => 'last seen yesterday at '.$dt->format('H:i')];
                }

                return ['online' => false, 'label' => 'last seen '.$dt->format('M j').' at '.$dt->format('H:i')];
            } catch (\Throwable) {
                // ignore malformed cache timestamp
            }
        }

        return ['online' => false, 'label' => 'Encrypted family chat'];
    }

    private function formatReactions(?array $raw, int $viewerId): array
    {
        if (! is_array($raw) || empty($raw)) {
            return [];
        }

        $grouped = [];
        foreach ($raw as $uid => $emoji) {
            if (! is_string($emoji) || $emoji === '') {
                continue;
            }
            if (! isset($grouped[$emoji])) {
                $grouped[$emoji] = ['emoji' => $emoji, 'count' => 0, 'reacted_by_me' => false];
            }
            $grouped[$emoji]['count']++;
            if ((int) $uid === $viewerId) {
                $grouped[$emoji]['reacted_by_me'] = true;
            }
        }

        return array_values($grouped);
    }

    private function formatMessage(ParentChildMessage $m, int $viewerId): array
    {
        $createdAt = $m->created_at;
        $dateLabel = 'Today';
        if ($createdAt) {
            if ($createdAt->isToday()) {
                $dateLabel = 'Today';
            } elseif ($createdAt->isYesterday()) {
                $dateLabel = 'Yesterday';
            } else {
                $dateLabel = $createdAt->format('M j, Y');
            }
        }

        $isDeleted = ! is_null($m->deleted_for_everyone_at);
        $replyTo = null;
        if ($m->replyTo) {
            $rt = $m->replyTo;
            $rtDeleted = ! is_null($rt->deleted_for_everyone_at);
            $rtPreview = $rtDeleted
                ? 'This message was deleted'
                : ($rt->media_type === 'audio'
                    ? '🎤 Voice note'
                    : ($rt->media_type === 'image'
                        ? '📷 '.($rt->body ?: 'Photo')
                        : ($rt->media_type === 'video'
                            ? '📹 '.($rt->body ?: 'Video')
                            : (string) $rt->body)));

            $replyTo = [
                'id' => $rt->id,
                'sender_name' => (int) $rt->sender_id === $viewerId ? 'You' : ($rt->sender?->name ?: 'Family Member'),
                'is_mine' => (int) $rt->sender_id === $viewerId,
                'preview' => mb_strimwidth($rtPreview, 0, 90, '…'),
                'media_type' => $rtDeleted ? null : $rt->media_type,
            ];
        }

        return [
            'id' => $m->id,
            'sender_id' => $m->sender_id,
            'sender_name' => $m->sender?->name ?: 'Family Member',
            'is_mine' => (int) $m->sender_id === $viewerId,
            'message_type' => $m->message_type,
            'request_category' => $m->request_category,
            'request_status' => $m->request_status,
            'response_note' => $m->response_note,
            'responded_at' => $m->responded_at?->toIso8601String(),
            'responded_at_human' => $m->responded_at?->diffForHumans(),
            'responder_name' => $m->respondedBy?->name,
            'body' => $isDeleted ? 'This message was deleted' : $m->body,
            'media_type' => $isDeleted ? null : $m->media_type,
            'audio_duration' => $isDeleted ? null : $m->audio_duration,
            'media_url' => $isDeleted ? null : ($m->media_path ? route('family-connect.media', $m->id, false) : $m->media_url),
            'shared_resource' => (! $isDeleted && $m->sharedResource) ? [
                'id' => $m->sharedResource->id,
                'title' => $m->sharedResource->title,
                'slug' => $m->sharedResource->slug,
                'summary' => $m->sharedResource->summary,
                'format' => $m->sharedResource->format,
                'read_time_minutes' => $m->sharedResource->read_time_minutes,
            ] : null,
            'reply_to' => $replyTo,
            'reactions' => $isDeleted ? [] : $this->formatReactions($m->reactions, $viewerId),
            'is_edited' => ! $isDeleted && ! is_null($m->edited_at),
            'is_deleted' => $isDeleted,
            'can_edit' => ! $isDeleted
                && (int) $m->sender_id === $viewerId
                && $m->message_type === 'text'
                && ! $m->media_path
                && ($createdAt ? $createdAt->gt(now()->subMinutes(15)) : false),
            'delivered_at' => $m->delivered_at?->toIso8601String(),
            'read_at' => $m->read_at?->toIso8601String(),
            'created_at_human' => $createdAt?->diffForHumans() ?? 'Just now',
            'created_time' => $createdAt?->format('H:i') ?? '',
            'created_date_label' => $dateLabel,
        ];
    }

    public function index(Request $request): Response
    {
        $user = $request->user();
        $this->touchPresence((int) $user->id);
        ParentEducationCatalog::ensureSeeded();

        // Mark all incoming undelivered messages for this user as delivered
        ParentChildMessage::where('recipient_id', $user->id)
            ->whereNull('delivered_at')
            ->update(['delivered_at' => now()]);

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

        if ($activeConnection) {
            $now = now();
            ParentChildMessage::where('trusted_connection_id', $activeConnection->id)
                ->where('recipient_id', $user->id)
                ->whereNull('read_at')
                ->update(['read_at' => $now, 'delivered_at' => $now]);
        }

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

            $lastMsg = ParentChildMessage::where('trusted_connection_id', $conn->id)
                ->latest()
                ->first();

            $lastPreview = 'Encrypted family chat · Tap to message';
            $lastTime = '';
            if ($lastMsg) {
                if (! is_null($lastMsg->deleted_for_everyone_at)) {
                    $lastPreview = '🚫 This message was deleted';
                } elseif ($lastMsg->media_type === 'audio') {
                    $lastPreview = '🎤 Voice note';
                } elseif ($lastMsg->media_type === 'image') {
                    $lastPreview = '📷 '.($lastMsg->body ?: 'Photo');
                } elseif ($lastMsg->media_type === 'video') {
                    $lastPreview = '📹 '.($lastMsg->body ?: 'Video');
                } elseif ($lastMsg->message_type === 'support_request') {
                    $lastPreview = '🆘 '.($lastMsg->body ?: 'Support Request');
                } elseif ($lastMsg->message_type === 'shared_resource') {
                    $lastPreview = '📖 '.($lastMsg->body ?: 'Shared a guide');
                } else {
                    $lastPreview = (string) $lastMsg->body;
                }

                if ($lastMsg->created_at) {
                    $lastTime = $lastMsg->created_at->isToday()
                        ? $lastMsg->created_at->format('H:i')
                        : ($lastMsg->created_at->isYesterday() ? 'Yesterday' : $lastMsg->created_at->format('d/m/y'));
                }
            }

            $presence = $this->resolvePresence($partnerUser?->id);

            return [
                'connection_id' => $conn->id,
                'is_parent_side' => $isParentSide,
                'relationship' => $conn->relationship,
                'persona' => $conn->resolveParentPersona($conn->trustedUser),
                'partner_id' => $partnerUser?->id,
                'partner_name' => $partnerUser?->name ?: ($conn->contact_name ?: 'Family Member'),
                'partner_avatar' => $partnerUser?->avatar ? '/storage/'.$partnerUser->avatar : null,
                'partner_online' => $presence['online'],
                'partner_last_seen_label' => $presence['label'],
                'unread_count' => $unreadCount,
                'pending_requests_count' => $pendingRequestsCount,
                'last_message_preview' => mb_strimwidth($lastPreview, 0, 72, '…'),
                'last_message_time' => $lastTime,
                'last_message_is_mine' => $lastMsg ? ((int) $lastMsg->sender_id === (int) $user->id) : false,
                'last_message_delivered' => $lastMsg ? ! is_null($lastMsg->delivered_at) : false,
                'last_message_read' => $lastMsg ? ! is_null($lastMsg->read_at) : false,
                'permissions' => $conn->normalizedPermissions($conn->trustedUser),
            ];
        })->values();

        $messages = collect();
        if ($activeConnection) {
            $messages = ParentChildMessage::where('trusted_connection_id', $activeConnection->id)
                ->with([
                    'sender:id,name',
                    'respondedBy:id,name',
                    'replyTo.sender:id,name',
                    'sharedResource:id,title,slug,summary,format,read_time_minutes,audience_persona',
                ])
                ->oldest()
                ->take(100)
                ->get()
                ->map(fn (ParentChildMessage $m) => $this->formatMessage($m, (int) $user->id));
        }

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
            'hasExplicitThread' => $requestedId > 0,
            'messages' => $messages,
            'shareableResources' => $shareableResources,
        ]);
    }

    /**
     * Send text, media, support request, check-in, or shared educational resource.
     */
    public function send(Request $request)
    {
        $validated = $request->validate([
            'trusted_connection_id' => 'required|exists:trusted_connections,id',
            'message_type' => 'required|in:text,support_request,check_in,shared_resource,encouragement',
            'request_category' => 'nullable|in:pads_supplies,pain_comfort,school_emergency,talk_question,clinic_help',
            'shared_resource_id' => 'nullable|exists:educational_resources,id',
            'reply_to_message_id' => 'nullable|integer|exists:parent_child_messages,id',
            'body' => 'nullable|string|max:1500',
            'media' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif,mp4,webm,mov|max:25600',
            'audio' => 'nullable|file|extensions:webm,ogg,mp3,wav,m4a,mp4|max:8192',
            'audio_duration' => 'nullable|integer|min:0|max:600',
        ]);

        $user = $request->user();
        $this->touchPresence((int) $user->id);

        $connection = TrustedConnection::where('id', $validated['trusted_connection_id'])
            ->where('status', 'active')
            ->firstOrFail();

        $isPrimary = (int) $connection->primary_user_id === (int) $user->id;
        $isTrusted = (int) $connection->trusted_user_id === (int) $user->id;

        if ((! $isPrimary && ! $isTrusted) || ! $connection->trusted_user_id) {
            abort(403, 'Unauthorized family connection.');
        }

        $recipientId = $isPrimary ? $connection->trusted_user_id : $connection->primary_user_id;

        // Validate quoted reply belongs to the same family connection
        $replyToId = null;
        if (! empty($validated['reply_to_message_id'])) {
            $existsInConn = ParentChildMessage::where('id', (int) $validated['reply_to_message_id'])
                ->where('trusted_connection_id', $connection->id)
                ->exists();
            if ($existsInConn) {
                $replyToId = (int) $validated['reply_to_message_id'];
            }
        }

        $mediaPath = null;
        $mediaType = null;
        $audioDuration = null;

        if ($request->hasFile('audio')) {
            $audioFile = $request->file('audio');
            $mediaPath = $audioFile->store('family-connect-media', 'local');
            $mediaType = 'audio';
            $audioDuration = isset($validated['audio_duration']) ? (int) $validated['audio_duration'] : null;
        } elseif ($request->hasFile('media')) {
            $file = $request->file('media');
            $mediaPath = $file->store('family-connect-media', 'local');
            $ext = strtolower($file->getClientOriginalExtension());
            $mediaType = in_array($ext, ['mp4', 'webm', 'mov'], true) ? 'video' : 'image';
        }

        $body = trim((string) ($validated['body'] ?? ''));
        if ($body === '' && ! empty($validated['shared_resource_id'])) {
            $res = EducationalResource::find($validated['shared_resource_id']);
            $body = $res
                ? "Shared a helpful guide with you: \"{$res->title}\""
                : 'Shared an educational guide with you.';
        } elseif ($body === '' && $mediaPath) {
            $body = match ($mediaType) {
                'audio' => 'Voice note',
                'video' => 'Shared a video',
                default => 'Shared a photo',
            };
        }

        if ($body === '' && ! $mediaPath) {
            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return response()->json(['message' => 'Please enter a message or attach media.'], 422);
            }

            return back()->withErrors(['body' => 'Please enter a message or select a quick support option.']);
        }

        // Guardrail check against active House Rules
        if ($body !== '') {
            $guardrail = app(PlatformGuardrailService::class)->evaluateContent($body, 'family_connect');
            if ($guardrail['status'] === 'blocked') {
                if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                    return response()->json(['message' => $guardrail['reason']], 422);
                }

                return back()->withErrors(['body' => $guardrail['reason']]);
            }
        }

        // Clear sender typing indicator immediately
        Cache::forget("typing:conn:{$connection->id}:user:{$user->id}");

        $recipientOnline = Cache::has("presence:user:{$recipientId}");

        $created = ParentChildMessage::create([
            'trusted_connection_id' => $connection->id,
            'sender_id' => $user->id,
            'recipient_id' => $recipientId,
            'message_type' => $validated['message_type'],
            'request_category' => $validated['message_type'] === 'support_request'
                ? ($validated['request_category'] ?? 'pads_supplies')
                : null,
            'request_status' => $validated['message_type'] === 'support_request' ? 'pending' : null,
            'shared_resource_id' => $validated['shared_resource_id'] ?? null,
            'reply_to_message_id' => $replyToId,
            'body' => $body,
            'media_path' => $mediaPath,
            'media_type' => $mediaType,
            'audio_duration' => $audioDuration,
            'delivered_at' => $recipientOnline ? now() : null,
        ]);

        if ($mediaPath) {
            $created->update([
                'media_url' => route('family-connect.media', $created->id, false),
            ]);
        }

        $created->load(['sender:id,name', 'respondedBy:id,name', 'replyTo.sender:id,name', 'sharedResource:id,title,slug,summary,format,read_time_minutes']);

        MeImpactEvent::create([
            'event_type' => $validated['message_type'] === 'support_request'
                ? 'family_support_request_sent'
                : 'family_connect_message_sent',
            'province' => $user->province ?? 'Lusaka',
            'district' => $user->district ?? 'Lusaka',
            'anonymized_cohort' => 'Family-Connect',
            'metadata' => [
                'message_type' => $validated['message_type'],
                'has_media' => ! is_null($mediaPath),
                'relationship' => $connection->relationship,
            ],
            'created_at' => now(),
        ]);

        // Notify recipient via Web Push + Live Heartbeat Queue
        $recipient = User::find($recipientId);
        if ($recipient) {
            $notifType = match ($validated['message_type']) {
                'support_request' => 'support_request',
                'check_in' => 'check_in',
                'shared_resource' => 'shared_guide',
                default => $mediaPath ? 'media_message' : 'chat_message',
            };
            $notifTitle = match ($notifType) {
                'support_request' => 'Family Support Request',
                'check_in' => 'Support Check-In',
                'shared_guide' => 'Shared Guide',
                'media_message' => 'Family Media Message',
                default => 'Family Connect',
            };
            WebPushService::notifyUser(
                $recipient,
                $notifTitle,
                "{$user->name} sent you a message in Family Connect.",
                "/family-connect?connection={$connection->id}",
                "family-conn-{$connection->id}",
                $notifType
            );
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'success' => true,
                'message' => $this->formatMessage($created, (int) $user->id),
            ]);
        }

        $flashMessage = match ($validated['message_type']) {
            'support_request' => 'Support request sent discreetly.',
            'shared_resource' => 'Educational guide shared in Family Connect!',
            'check_in' => 'Support check-in sent!',
            default => 'Message sent.',
        };

        return back()->with('success', $flashMessage);
    }

    /**
     * Update a Support Request with an INLINE response attached directly to that request (no separate message).
     */
    public function updateRequestStatus(Request $request, ParentChildMessage $message)
    {
        $validated = $request->validate([
            'request_status' => 'required|in:acknowledged,fulfilled',
            'reply_note' => 'nullable|string|max:500',
        ]);

        $user = $request->user();
        $connection = $message->connection;

        if (
            ! $connection
            || ((int) $connection->trusted_user_id !== (int) $user->id && (int) $connection->primary_user_id !== (int) $user->id)
        ) {
            abort(403);
        }

        $note = trim((string) ($validated['reply_note'] ?? ''));
        if ($note !== '') {
            $guardrail = app(PlatformGuardrailService::class)->evaluateContent($note, 'family_connect');
            if ($guardrail['status'] === 'blocked') {
                return back()->withErrors(['reply_note' => $guardrail['reason']]);
            }
        }
        if ($note === '') {
            $note = $validated['request_status'] === 'fulfilled'
                ? 'Sorted for you!'
                : 'Not sorted yet — noted and following up.';
        }

        $message->update([
            'request_status' => $validated['request_status'],
            'response_note' => $note,
            'responded_at' => now(),
            'responded_by_id' => $user->id,
            'read_at' => $message->read_at ?? now(),
        ]);

        $message->load(['sender:id,name', 'respondedBy:id,name', 'sharedResource:id,title,slug,summary,format,read_time_minutes']);

        // Notify the original requester that their support request has an inline response
        $recipientId = (int) $connection->trusted_user_id === (int) $user->id
            ? $connection->primary_user_id
            : $connection->trusted_user_id;

        if ($recipientId && (int) $recipientId !== (int) $user->id) {
            $recipient = User::find($recipientId);
            if ($recipient) {
                WebPushService::notifyUser(
                    $recipient,
                    'Support Request Updated',
                    "{$user->name} responded to your support request.",
                    "/family-connect?connection={$connection->id}",
                    "family-req-{$message->id}",
                    'request_response'
                );
            }
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'success' => true,
                'message' => $this->formatMessage($message, (int) $user->id),
            ]);
        }

        return back()->with('success', $validated['request_status'] === 'fulfilled'
            ? 'Marked as sorted!'
            : 'Support request acknowledged.');
    }

    /**
     * Private authenticated media streaming restricted strictly to the two members of the family connection.
     */
    public function streamMedia(Request $request, ParentChildMessage $message)
    {
        $user = $request->user();
        $connection = $message->connection;

        if (
            ! $connection
            || ((int) $connection->trusted_user_id !== (int) $user->id && (int) $connection->primary_user_id !== (int) $user->id)
        ) {
            abort(403, 'Unauthorized media access.');
        }

        if (! $message->media_path || ! Storage::disk('local')->exists($message->media_path)) {
            abort(404, 'Media file not found.');
        }

        return response()->file(Storage::disk('local')->path($message->media_path));
    }

    /**
     * Ephemeral live typing presence stored in Cache (5-second TTL).
     */
    public function typing(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'trusted_connection_id' => 'required|exists:trusted_connections,id',
            'is_typing' => 'required|boolean',
        ]);

        $user = $request->user();
        $connection = TrustedConnection::where('id', $validated['trusted_connection_id'])
            ->where('status', 'active')
            ->firstOrFail();

        if ((int) $connection->primary_user_id !== (int) $user->id && (int) $connection->trusted_user_id !== (int) $user->id) {
            abort(403);
        }

        $key = "typing:conn:{$connection->id}:user:{$user->id}";
        if ($validated['is_typing']) {
            Cache::put($key, now()->timestamp, now()->addSeconds(5));
        } else {
            Cache::forget($key);
        }

        return response()->json(['ok' => true]);
    }

    /**
     * Fast delta sync endpoint for realtime messages, live typing bubble, read receipts & inline request updates.
     */
    public function sync(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->touchPresence((int) $user->id);

        $connId = (int) $request->query('connection', 0);
        $afterId = (int) $request->query('after_id', 0);

        // Mark all incoming undelivered messages for this user as delivered
        ParentChildMessage::where('recipient_id', $user->id)
            ->whereNull('delivered_at')
            ->update(['delivered_at' => now()]);

        $connection = TrustedConnection::where('id', $connId)
            ->where('status', 'active')
            ->with(['primaryUser:id,name', 'trustedUser:id,name'])
            ->first();

        if (
            ! $connection
            || ((int) $connection->primary_user_id !== (int) $user->id && (int) $connection->trusted_user_id !== (int) $user->id)
        ) {
            return response()->json([
                'new_messages' => [],
                'updated_requests' => [],
                'updated_messages' => [],
                'partner_typing' => false,
                'partner_online' => false,
                'partner_last_seen_label' => 'Encrypted family chat',
            ]);
        }

        // Mark incoming unread messages in this active thread as read
        $now = now();
        ParentChildMessage::where('trusted_connection_id', $connection->id)
            ->where('recipient_id', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => $now, 'delivered_at' => $now]);

        $newMessages = ParentChildMessage::where('trusted_connection_id', $connection->id)
            ->where('id', '>', $afterId)
            ->with(['sender:id,name', 'respondedBy:id,name', 'replyTo.sender:id,name', 'sharedResource:id,title,slug,summary,format,read_time_minutes'])
            ->oldest()
            ->get()
            ->map(fn (ParentChildMessage $m) => $this->formatMessage($m, (int) $user->id))
            ->values();

        // Sync recent message mutations (edits, deletes, emoji reactions)
        $updatedMessages = ParentChildMessage::where('trusted_connection_id', $connection->id)
            ->latest()
            ->take(40)
            ->get()
            ->map(fn (ParentChildMessage $m) => [
                'id' => $m->id,
                'body' => ! is_null($m->deleted_for_everyone_at) ? 'This message was deleted' : $m->body,
                'is_edited' => is_null($m->deleted_for_everyone_at) && ! is_null($m->edited_at),
                'is_deleted' => ! is_null($m->deleted_for_everyone_at),
                'reactions' => ! is_null($m->deleted_for_everyone_at) ? [] : $this->formatReactions($m->reactions, (int) $user->id),
            ])
            ->values();

        // Sync inline support request statuses & response notes so updates appear in place without reload
        $updatedRequests = ParentChildMessage::where('trusted_connection_id', $connection->id)
            ->where('message_type', 'support_request')
            ->with('respondedBy:id,name')
            ->latest()
            ->take(25)
            ->get()
            ->map(fn (ParentChildMessage $m) => [
                'id' => $m->id,
                'request_status' => $m->request_status,
                'response_note' => $m->response_note,
                'responded_at' => $m->responded_at?->toIso8601String(),
                'responded_at_human' => $m->responded_at?->diffForHumans(),
                'responder_name' => $m->respondedBy?->name,
            ])
            ->values();

        $isParentSide = (int) $connection->trusted_user_id === (int) $user->id;
        $partnerUser = $isParentSide ? $connection->primaryUser : $connection->trustedUser;
        $partnerTyping = $partnerUser
            ? Cache::has("typing:conn:{$connection->id}:user:{$partnerUser->id}")
            : false;
        $presence = $this->resolvePresence($partnerUser?->id);

        $deliveredUpToId = (int) (ParentChildMessage::where('trusted_connection_id', $connection->id)
            ->where('sender_id', $user->id)
            ->whereNotNull('delivered_at')
            ->max('id') ?? 0);

        $readUpToId = (int) (ParentChildMessage::where('trusted_connection_id', $connection->id)
            ->where('sender_id', $user->id)
            ->whereNotNull('read_at')
            ->max('id') ?? 0);

        $totalUnreadCount = ParentChildMessage::where('recipient_id', $user->id)
            ->whereNull('read_at')
            ->count();

        return response()->json([
            'new_messages' => $newMessages,
            'updated_messages' => $updatedMessages,
            'updated_requests' => $updatedRequests,
            'delivered_up_to_id' => $deliveredUpToId,
            'read_up_to_id' => $readUpToId,
            'total_unread_count' => $totalUnreadCount,
            'partner_typing' => $partnerTyping,
            'partner_online' => $presence['online'],
            'partner_last_seen_label' => $presence['label'],
            'partner_name' => $partnerUser ? explode(' ', trim($partnerUser->name))[0] : 'Family member',
        ]);
    }

    /**
     * Toggle an emoji reaction on a Family Connect message.
     */
    public function react(Request $request, ParentChildMessage $message): JsonResponse
    {
        $validated = $request->validate([
            'emoji' => 'required|string|in:❤️,💜,👍,🙏,😂,😢',
        ]);

        $user = $request->user();
        $connection = $message->connection;
        if (
            ! $connection
            || ((int) $connection->primary_user_id !== (int) $user->id && (int) $connection->trusted_user_id !== (int) $user->id)
        ) {
            abort(403);
        }

        if (! is_null($message->deleted_for_everyone_at)) {
            return response()->json(['success' => false, 'message' => 'Cannot react to a deleted message.'], 422);
        }

        $reactions = is_array($message->reactions) ? $message->reactions : [];
        $uidKey = (string) $user->id;
        if (($reactions[$uidKey] ?? null) === $validated['emoji']) {
            unset($reactions[$uidKey]);
        } else {
            $reactions[$uidKey] = $validated['emoji'];
        }

        $message->update(['reactions' => empty($reactions) ? null : $reactions]);

        return response()->json([
            'success' => true,
            'message_id' => $message->id,
            'reactions' => $this->formatReactions($message->reactions, (int) $user->id),
        ]);
    }

    /**
     * Edit sender's own text message within 15 minutes of sending.
     */
    public function updateMessage(Request $request, ParentChildMessage $message): JsonResponse
    {
        $user = $request->user();
        if ((int) $message->sender_id !== (int) $user->id) {
            abort(403, 'You can only edit your own messages.');
        }

        if (! is_null($message->deleted_for_everyone_at) || $message->message_type !== 'text' || $message->media_path) {
            return response()->json(['success' => false, 'message' => 'This message cannot be edited.'], 422);
        }

        if ($message->created_at && $message->created_at->lt(now()->subMinutes(15))) {
            return response()->json(['success' => false, 'message' => 'Messages can only be edited within 15 minutes.'], 422);
        }

        $validated = $request->validate([
            'body' => 'required|string|max:1500',
        ]);

        $body = trim($validated['body']);
        $guardrail = app(PlatformGuardrailService::class)->evaluateContent($body, 'family_connect');
        if ($guardrail['status'] === 'blocked') {
            return response()->json(['success' => false, 'message' => $guardrail['reason']], 422);
        }

        $message->update([
            'body' => $body,
            'edited_at' => now(),
        ]);

        $message->load(['sender:id,name', 'respondedBy:id,name', 'replyTo.sender:id,name', 'sharedResource:id,title,slug,summary,format,read_time_minutes']);

        return response()->json([
            'success' => true,
            'message' => $this->formatMessage($message, (int) $user->id),
        ]);
    }

    /**
     * Delete sender's own message for everyone (WhatsApp-style soft tombstone).
     */
    public function destroyMessage(Request $request, ParentChildMessage $message): JsonResponse
    {
        $user = $request->user();
        if ((int) $message->sender_id !== (int) $user->id) {
            abort(403, 'You can only delete your own messages.');
        }

        if ($message->media_path && Storage::disk('local')->exists($message->media_path)) {
            Storage::disk('local')->delete($message->media_path);
        }

        $message->update([
            'body' => 'This message was deleted',
            'media_path' => null,
            'media_type' => null,
            'media_url' => null,
            'audio_duration' => null,
            'reactions' => null,
            'deleted_for_everyone_at' => now(),
        ]);

        $message->load(['sender:id,name', 'respondedBy:id,name', 'replyTo.sender:id,name', 'sharedResource:id,title,slug,summary,format,read_time_minutes']);

        return response()->json([
            'success' => true,
            'message' => $this->formatMessage($message, (int) $user->id),
        ]);
    }
}
