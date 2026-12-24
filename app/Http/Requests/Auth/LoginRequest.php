<?php

namespace App\Http\Requests\Auth;

use App\Models\AuthActivityLog;
use App\Models\User;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LoginRequest extends FormRequest
{
    protected ?string $throttleKey = null;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string'], // Accepts either Email OR Username
            'password' => ['required', 'string'],
        ];
    }

    /**
     * Attempt authentication using either email or username, enforcing suspension & logging auth activity.
     *
     * @throws ValidationException
     */
    public function authenticate(): void
    {
        $this->ensureIsNotRateLimited();

        $identifier = trim((string) $this->input('email'));
        $field = filter_var($identifier, FILTER_VALIDATE_EMAIL) ? 'email' : 'username';
        $normalized = $field === 'email' ? strtolower($identifier) : $identifier;

        $candidate = User::where($field, $normalized)->first();

        if ($candidate && $candidate->is_suspended) {
            AuthActivityLog::logEvent(
                userId: $candidate->id,
                identifier: $identifier,
                eventType: 'login_failed',
                notes: 'Blocked login attempt on suspended account',
                performedBy: $candidate->id,
            );

            throw ValidationException::withMessages([
                'email' => 'Your account has been suspended or deactivated. Please contact Wright Finder Trans Admin.',
            ]);
        }

        if (! Auth::attempt([$field => $normalized, 'password' => (string) $this->input('password')], $this->boolean('remember'))) {
            RateLimiter::hit($this->throttleKey());

            AuthActivityLog::logEvent(
                userId: $candidate?->id,
                identifier: $identifier,
                eventType: 'login_failed',
                notes: 'Invalid credentials',
                performedBy: $candidate?->id,
            );

            throw ValidationException::withMessages([
                'email' => trans('auth.failed'),
            ]);
        }

        $user = Auth::user();
        if ($user) {
            $user->forceFill([
                'last_login_at' => now(),
                'last_login_ip' => $this->ip(),
            ])->save();

            AuthActivityLog::logEvent(
                userId: $user->id,
                identifier: $identifier,
                eventType: 'login_success',
                notes: "Signed in via {$field}",
                performedBy: $user->id,
            );
        }

        RateLimiter::clear($this->throttleKey());
    }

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

    public function throttleKey(): string
    {
        if ($this->throttleKey !== null) {
            return $this->throttleKey;
        }

        return $this->throttleKey = Str::transliterate(Str::lower($this->string('email')).'|'.$this->ip());
    }
}
