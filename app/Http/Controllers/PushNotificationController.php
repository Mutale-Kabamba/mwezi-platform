<?php

namespace App\Http\Controllers;

use App\Models\ParentChildMessage;
use App\Models\PushSubscription;
use App\Models\TrustedConnection;
use App\Services\WebPushService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PushNotificationController extends Controller
{
    public function vapidPublicKey(): JsonResponse
    {
        return response()->json([
            'public_key' => WebPushService::getPublicKey(),
        ]);
    }

    public function subscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => 'required|string|max:500',
            'keys.p256dh' => 'nullable|string|max:255',
            'keys.auth' => 'nullable|string|max:255',
            'contentEncoding' => 'nullable|string|max:40',
        ]);

        $user = $request->user();
        $endpoint = trim($validated['endpoint']);
        $hash = hash('sha256', $endpoint);

        $sub = PushSubscription::updateOrCreate(
            ['endpoint_hash' => $hash],
            [
                'user_id' => $user->id,
                'endpoint' => $endpoint,
                'public_key' => $validated['keys']['p256dh'] ?? null,
                'auth_token' => $validated['keys']['auth'] ?? null,
                'content_encoding' => $validated['contentEncoding'] ?? 'aes128gcm',
                'user_agent' => substr((string) $request->userAgent(), 0, 255),
            ]
        );

        return response()->json([
            'success' => true,
            'subscription_id' => $sub->id,
        ]);
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => 'required|string|max:500',
        ]);

        $user = $request->user();
        $hash = hash('sha256', trim($validated['endpoint']));

        PushSubscription::where('user_id', $user->id)
            ->where('endpoint_hash', $hash)
            ->delete();

        return response()->json(['success' => true]);
    }

    /**
     * Lightweight global live heartbeat for unread badges, toast alerts & Service Worker notifications.
     */
    public function heartbeat(Request $request): JsonResponse
    {
        $user = $request->user();

        $unreadConnectCount = ParentChildMessage::where('recipient_id', $user->id)
            ->whereNull('read_at')
            ->count();

        $pendingCompanionRequestsCount = TrustedConnection::where('trusted_user_id', $user->id)
            ->where('status', 'pending')
            ->count();

        $notifications = WebPushService::pullQueuedNotifications($user->id);

        return response()->json([
            'unread_connect_count' => $unreadConnectCount,
            'pending_companion_requests_count' => $pendingCompanionRequestsCount,
            'notifications' => $notifications,
            'has_push_subscription' => PushSubscription::where('user_id', $user->id)->exists(),
            'server_time' => now()->toIso8601String(),
        ]);
    }

    /**
     * Service Worker fallback endpoint when a 0-byte push wakes the SW while the app is closed.
     */
    public function pullLatest(Request $request): JsonResponse
    {
        $user = $request->user();
        $latest = WebPushService::peekLatestNotification($user->id);

        return response()->json([
            'notification' => $latest ?: [
                'title' => 'Mwezi',
                'body' => 'New family message or update — tap to open.',
                'url' => '/family-connect',
                'tag' => 'mwezi-push',
            ],
        ]);
    }

    /**
     * Send an immediate real Web Push test alert (useful after closing/minimizing the installed PWA).
     */
    public function testPush(Request $request): JsonResponse
    {
        $user = $request->user();
        WebPushService::notifyUser(
            $user,
            'Mwezi Push Ready',
            'Background alerts are active even when Mwezi is closed.',
            '/family-connect',
            'mwezi-test-push'
        );

        return response()->json([
            'success' => true,
            'subscriptions_count' => PushSubscription::where('user_id', $user->id)->count(),
        ]);
    }
}
