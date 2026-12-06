<?php

namespace App\Http\Requests\Auth;

use Illuminate\Auth\Events\Lockout;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LoginRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'email' => ['sometimes', 'nullable', 'string'],
            'login' => ['sometimes', 'nullable', 'string'],
            'password' => ['required', 'string'],
        ];
    }

    /**
     * Attempt to authenticate the request's credentials.
     *
     * @throws ValidationException
     */
    public function authenticate(): void
    {
        $this->ensureIsNotRateLimited();

        $identifier = trim((string) ($this->input('login') ?: $this->input('email')));

        if (empty($identifier)) {
            throw ValidationException::withMessages([
                'email' => 'Please enter your phone number, email, or username.',
            ]);
        }

        $lowerIdentifier = Str::lower($identifier);
        $user = \App\Models\User::where('email', $identifier)
            ->orWhere('email', $lowerIdentifier)
            ->orWhere('phone', $identifier)
            ->orWhere('username', $identifier)
            ->first();

        $inputPassword = (string) $this->input('password');
        $authenticatedUser = null;

        if ($user && \Illuminate\Support\Facades\Hash::check($inputPassword, $user->password)) {
            $authenticatedUser = $user;
        } elseif ($user) {
            // Support under-15 child login using the parent's same email/phone + the child's access code as password
            $guardianConnections = \App\Models\TrustedConnection::where('trusted_user_id', $user->id)
                ->whereIn('relationship', ['guardian', 'mother', 'father', 'aunt', 'uncle'])
                ->where('status', 'active')
                ->with('primaryUser')
                ->get();

            foreach ($guardianConnections as $conn) {
                $child = $conn->primaryUser;
                if (!$child) {
                    continue;
                }
                if (
                    \Illuminate\Support\Facades\Hash::check($inputPassword, $child->password)
                    || ($child->pin_code_hash && \Illuminate\Support\Facades\Hash::check($inputPassword, $child->pin_code_hash))
                ) {
                    $authenticatedUser = $child;
                    break;
                }
            }
        }

        if (! $authenticatedUser) {
            RateLimiter::hit($this->throttleKey());

            throw ValidationException::withMessages([
                'email' => trans('auth.failed'),
            ]);
        }

        Auth::login($authenticatedUser, $this->boolean('remember'));

        RateLimiter::clear($this->throttleKey());
    }

    /**
     * Ensure the login request is not rate limited.
     *
     * @throws ValidationException
     */
    public function ensureIsNotRateLimited(): void
    {
        if (! RateLimiter::tooManyAttempts($this->throttleKey(), 5)) {
            return;
        }

        event(new Lockout($this));

        $seconds = RateLimiter::availableIn($this->throttleKey());

        throw ValidationException::withMessages([
            'email' => trans('auth.throttle', [
                'seconds' => $seconds,
                'minutes' => ceil($seconds / 60),
            ]),
        ]);
    }

    /**
     * Get the rate limiting throttle key for the request.
     */
    public function throttleKey(): string
    {
        $identifier = $this->input('login') ?: $this->input('email');
        return Str::transliterate(Str::lower((string) $identifier).'|'.$this->ip());
    }
}
