<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\PhonePasswordResetOtp;
use App\Models\User;
use App\Services\SmsAlertService;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;

class PhonePasswordResetController extends Controller
{
    public function sendOtp(Request $request, SmsAlertService $smsService): RedirectResponse
    {
        $validated = $request->validate([
            'phone' => 'required|string|max:30',
        ]);

        $normalized = $smsService->normalizeZambianPhone($validated['phone']);
        if (!$normalized) {
            throw ValidationException::withMessages([
                'phone' => ['Please enter a valid phone number (e.g. 0977123456 or +260977123456).'],
            ]);
        }

        $user = $this->findUserByPhone($validated['phone'], $normalized);

        if ($user) {
            // Invalidate any previous active OTPs for this user
            PhonePasswordResetOtp::where('user_id', $user->id)
                ->whereNull('used_at')
                ->update(['used_at' => now()]);

            $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

            PhonePasswordResetOtp::create([
                'user_id' => $user->id,
                'phone' => $normalized,
                'otp_hash' => Hash::make($otp),
                'attempts' => 0,
                'expires_at' => now()->addMinutes(10),
            ]);

            $smsService->sendPasswordResetOtp($normalized, $otp, $user->id);
        }

        return back()->with([
            'status' => 'If an account is registered with that phone number, a 6-digit reset code has been sent via SMS.',
            'phone_otp_sent' => true,
            'phone_otp_target' => $normalized,
        ]);
    }

    public function resetWithOtp(Request $request, SmsAlertService $smsService): RedirectResponse
    {
        $validated = $request->validate([
            'phone' => 'required|string|max:30',
            'otp' => 'required|digits:6',
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ]);

        $normalized = $smsService->normalizeZambianPhone($validated['phone']);
        if (!$normalized) {
            throw ValidationException::withMessages([
                'phone' => ['Please enter a valid phone number.'],
            ]);
        }

        $record = PhonePasswordResetOtp::where('phone', $normalized)
            ->whereNull('used_at')
            ->latest()
            ->first();

        if (!$record || $record->expires_at->isPast()) {
            throw ValidationException::withMessages([
                'otp' => ['This reset code has expired or is invalid. Please request a new code.'],
            ]);
        }

        if ($record->attempts >= 5) {
            $record->update(['used_at' => now()]);
            throw ValidationException::withMessages([
                'otp' => ['Too many incorrect attempts. Please request a new 6-digit code.'],
            ]);
        }

        if (!Hash::check($validated['otp'], $record->otp_hash)) {
            $record->increment('attempts');
            throw ValidationException::withMessages([
                'otp' => ['Incorrect 6-digit code. Please check your SMS and try again.'],
            ]);
        }

        $user = $record->user;
        if (!$user) {
            throw ValidationException::withMessages([
                'phone' => ['We could not find an account for this phone number.'],
            ]);
        }

        $record->update(['used_at' => now()]);

        $user->forceFill([
            'password' => Hash::make($validated['password']),
            'remember_token' => Str::random(60),
        ])->save();

        event(new PasswordReset($user));

        return redirect()->route('login')->with('status', 'Your password has been reset! You can now sign in with your new password.');
    }

    protected function findUserByPhone(string $rawInput, string $normalized): ?User
    {
        $digits = preg_replace('/\D+/', '', $normalized);
        $localZero = str_starts_with($digits, '260') && strlen($digits) === 12
            ? '0' . substr($digits, 3)
            : null;
        $shortNine = str_starts_with($digits, '260') && strlen($digits) === 12
            ? substr($digits, 3)
            : null;

        $candidates = array_values(array_unique(array_filter([
            trim($rawInput),
            $normalized,
            $digits,
            $localZero,
            $shortNine,
        ])));

        return User::whereIn('phone', $candidates)->first();
    }
}
