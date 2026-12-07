<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => function () use ($request) {
                $user = $request->user();
                $familyConnectUnreadCount = 0;

                if ($user && \Illuminate\Support\Facades\Schema::hasTable('parent_child_messages')) {
                    $familyConnectUnreadCount = \App\Models\ParentChildMessage::where('recipient_id', $user->id)
                        ->whereNull('read_at')
                        ->count();
                }

                return [
                    'user' => $user ? array_merge(
                        $user->load('privacySettings')->toArray(),
                        ['has_pin' => !is_null($user->pin_code_hash)]
                    ) : null,
                    'tierPolicy' => $user ? $user->tierPolicy() : null,
                    'familyConnectUnreadCount' => $familyConnectUnreadCount,
                    'vapidPublicKey' => $user ? \App\Services\WebPushService::getPublicKey() : '',
                ];
            },
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'info' => fn () => $request->session()->get('info'),
            ],
        ];
    }
}
