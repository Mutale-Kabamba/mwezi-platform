<?php

namespace App\Http\Controllers;

use App\Models\CycleLog;
use App\Models\UserDocument;
use App\Models\UserLearningProgress;
use App\Models\UserPrivacySetting;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Display the user's profile and privacy center.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();

        $privacy = UserPrivacySetting::firstOrCreate(
            ['user_id' => $user->id],
            [
                'allow_anonymous_forum_default' => true,
                'share_cycle_with_trusted' => false,
                'share_symptoms_with_trusted' => false,
                'receive_discreet_notifications' => true,
            ]
        );

        $cycleLogsCount = CycleLog::where('user_id', $user->id)->count();
        $completedGuidesCount = UserLearningProgress::where('user_id', $user->id)
            ->whereNotNull('completed_at')
            ->count();

        $documents = $user->documents()->latest()->get();

        $defaultNotifications = [
            'push' => true,
            'email' => true,
            'activity' => true,
            'messages' => true,
            'frequency' => 'all',
        ];

        $defaultAppearance = [
            'theme' => 'light',
            'font_size' => 'medium',
        ];

        $ua = (string) $request->userAgent();
        $deviceLabel = str_contains($ua, 'iPhone') ? 'iPhone'
            : (str_contains($ua, 'iPad') ? 'iPad'
                : (str_contains($ua, 'Android') ? 'Android Device'
                    : (str_contains($ua, 'Windows') ? 'Windows Browser'
                        : (str_contains($ua, 'Mac') ? 'Mac Browser' : 'Web Device'))));

        return Inertia::render('Profile/Index', [
            'mustVerifyEmail' => $user instanceof MustVerifyEmail,
            'status' => session('status'),
            'privacy' => $privacy,
            'documents' => $documents,
            'notificationPreferences' => array_merge($defaultNotifications, $user->notification_preferences ?? []),
            'appearancePreferences' => array_merge($defaultAppearance, $user->appearance_preferences ?? []),
            'loginActivity' => [
                [
                    'device' => $deviceLabel,
                    'ip' => $request->ip(),
                    'location' => trim(($user->district ? "{$user->district}, " : '') . ($user->province ?: 'Zambia')),
                    'last_active' => 'Active now',
                    'current' => true,
                ],
            ],
            'stats' => [
                'logs_count' => $cycleLogsCount,
                'completed_guides' => $completedGuidesCount,
                'has_pin' => !is_null($user->pin_code_hash),
            ],
        ]);
    }

    /**
     * Update the user's profile information or bio.
     */
    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|nullable|string|lowercase|email|max:255|unique:users,email,' . $user->id,
            'username' => 'sometimes|nullable|string|max:50|unique:users,username,' . $user->id,
            'preferred_language' => 'sometimes|nullable|in:en,bem,nya,toi,loz',
            'phone' => 'sometimes|nullable|string|max:30',
            'bio' => 'sometimes|nullable|string|max:150',
            'gender' => 'sometimes|nullable|in:female,male,prefer_not_to_say',
            'has_personal_cycle' => 'sometimes|nullable|boolean',
        ]);

        if (array_key_exists('gender', $validated) && $validated['gender'] === 'male') {
            $validated['has_personal_cycle'] = false;
        }

        if (array_key_exists('email', $validated) && !empty($validated['email']) && $user->email !== $validated['email']) {
            $user->email_verified_at = null;
        }

        if (array_key_exists('preferred_language', $validated) && empty($validated['preferred_language'])) {
            $validated['preferred_language'] = $user->preferred_language ?? 'en';
        }

        $user->fill($validated);
        $user->save();

        return Redirect::route('profile.edit')->with('success', 'Profile updated.');
    }

    /**
     * Upload or remove profile avatar picture.
     */
    public function updateAvatar(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($request->boolean('remove_avatar')) {
            if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
                Storage::disk('public')->delete(str_replace('/storage/', '', $user->avatar));
            }
            $user->avatar = null;
            $user->save();

            return Redirect::route('profile.edit')->with('success', 'Profile picture removed.');
        }

        $request->validate([
            'avatar' => 'required|image|mimes:jpg,jpeg,png,webp|max:5120',
        ]);

        if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
            Storage::disk('public')->delete(str_replace('/storage/', '', $user->avatar));
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $user->avatar = '/storage/' . $path;
        $user->save();

        return Redirect::route('profile.edit')->with('success', 'Profile picture updated.');
    }

    /**
     * Upload a personal document.
     */
    public function storeDocument(Request $request): RedirectResponse
    {
        $request->validate([
            'document' => 'required|file|mimes:pdf,doc,docx,png,jpg,jpeg|max:10240',
            'title' => 'nullable|string|max:180',
        ]);

        $file = $request->file('document');
        $path = $file->store('user-documents', 'public');

        UserDocument::create([
            'user_id' => $request->user()->id,
            'title' => $request->filled('title')
                ? $request->input('title')
                : pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
            'file_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'mime_type' => $file->getMimeType(),
            'file_size' => $file->getSize(),
        ]);

        return Redirect::route('profile.edit')->with('success', 'Document uploaded.');
    }

    /**
     * Delete a personal document.
     */
    public function destroyDocument(Request $request, UserDocument $document): RedirectResponse
    {
        if ($document->user_id !== $request->user()->id) {
            abort(403);
        }

        if ($document->file_path) {
            Storage::disk('public')->delete($document->file_path);
        }
        $document->delete();

        return Redirect::route('profile.edit')->with('success', 'Document removed.');
    }

    /**
     * Update notification preferences.
     */
    public function updateNotifications(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'push' => 'required|boolean',
            'email' => 'required|boolean',
            'activity' => 'required|boolean',
            'messages' => 'required|boolean',
            'frequency' => 'required|in:all,daily,important',
        ]);

        $user = $request->user();
        $user->notification_preferences = $validated;
        $user->save();

        return Redirect::route('profile.edit')->with('success', 'Notification settings saved.');
    }

    /**
     * Update appearance preferences (theme & font size).
     */
    public function updateAppearance(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'theme' => 'required|in:light,dark,system',
            'font_size' => 'required|in:small,medium,large',
            'preferred_language' => 'nullable|in:en,bem,nya,toi,loz',
        ]);

        $user = $request->user();
        $user->appearance_preferences = [
            'theme' => $validated['theme'],
            'font_size' => $validated['font_size'],
        ];
        if (!empty($validated['preferred_language'])) {
            $user->preferred_language = $validated['preferred_language'];
        }
        $user->save();

        return Redirect::route('profile.edit')->with('success', 'Appearance settings saved.');
    }

    /**
     * Toggle 2FA / security preferences.
     */
    public function updateSecurity(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'two_factor_enabled' => 'sometimes|boolean',
            'discreet_mode_enabled' => 'sometimes|boolean',
        ]);

        $user = $request->user();
        $user->fill($validated);
        $user->save();

        return Redirect::route('profile.edit')->with('success', 'Security settings updated.');
    }

    /**
     * Update granular privacy settings or preferred language.
     */
    public function updatePrivacy(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'preferred_language' => 'nullable|in:en,bem,nya,toi,loz',
            'allow_anonymous_forum_default' => 'sometimes|boolean',
            'share_cycle_with_trusted' => 'sometimes|boolean',
            'share_symptoms_with_trusted' => 'sometimes|boolean',
            'receive_discreet_notifications' => 'sometimes|boolean',
        ]);

        if (isset($validated['preferred_language'])) {
            $user->preferred_language = $validated['preferred_language'];
            $user->save();
        }

        $privacyData = array_intersect_key($validated, array_flip([
            'allow_anonymous_forum_default',
            'share_cycle_with_trusted',
            'share_symptoms_with_trusted',
            'receive_discreet_notifications',
        ]));

        if (!empty($privacyData)) {
            UserPrivacySetting::updateOrCreate(
                ['user_id' => $user->id],
                $privacyData
            );
        }

        if ($request->wantsJson()) {
            return response()->json(['success' => true]);
        }

        return back()->with('success', 'Preferences saved.');
    }

    /**
     * Verify 4-digit PIN for discreet mode unlock.
     */
    public function verifyPin(Request $request)
    {
        $validated = $request->validate([
            'pin' => 'required|string|digits:4',
        ]);

        $user = $request->user();
        if (!$user || !$user->pin_code_hash) {
            return response()->json(['valid' => true, 'message' => 'No PIN set.']);
        }

        $isValid = Hash::check($validated['pin'], $user->pin_code_hash);

        if (!$isValid) {
            return response()->json([
                'valid' => false,
                'message' => 'Incorrect 4-digit code. Access denied.',
            ], 422);
        }

        return response()->json([
            'valid' => true,
            'message' => 'PIN verified successfully.',
        ]);
    }

    /**
     * Set, change, or remove 4-digit quick PIN for discreet unlock.
     */
    public function updatePin(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($request->boolean('remove_pin')) {
            $user->pin_code_hash = null;
            $user->save();

            return Redirect::route('profile.edit')->with('success', '4-digit Quick PIN removed.');
        }

        $validated = $request->validate([
            'pin' => 'required|string|digits:4',
        ]);

        $user->pin_code_hash = Hash::make($validated['pin']);
        $user->save();

        return Redirect::route('profile.edit')->with('success', '4-digit Quick PIN updated.');
    }

    /**
     * Delete the user's account and all personal health data.
     */
    public function destroy(Request $request, \App\Services\UserDeletionService $deletionService): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        Auth::logout();

        $deletionService->deleteCompletely($user);

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
