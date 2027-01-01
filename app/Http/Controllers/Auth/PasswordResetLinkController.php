<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\PasswordResetMail;
use App\Models\AuthActivityLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetLinkController extends Controller
{
    /**
     * Display the password reset link request view.
     */
    public function create(): Response
    {
        return Inertia::render('Auth/ForgotPassword', [
            'status' => session('status'),
        ]);
    }

    /**
     * Handle an incoming password reset link request using branded WFT reset email.
     *
     * @throws ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'max:255'],
        ]);

        $identifier = trim($validated['email']);
        $isEmail = (bool) filter_var($identifier, FILTER_VALIDATE_EMAIL);

        $user = User::where($isEmail ? 'email' : 'username', $isEmail ? strtolower($identifier) : $identifier)->first();

        if (! $user) {
            throw ValidationException::withMessages([
                'email' => ['We could not find an account with that email address or username.'],
            ]);
        }

        if ($user->is_suspended) {
            throw ValidationException::withMessages([
                'email' => ['This account is suspended. Please contact an administrator.'],
            ]);
        }

        $token = Password::broker('users')->createToken($user);
        $resetUrl = route('password.reset', [
            'token' => $token,
            'email' => $user->email,
        ]);

        Mail::to($user->email)->send(new PasswordResetMail(
            recipientName: $user->name,
            resetUrl: $resetUrl,
            portalName: 'Wright Finder Trans Admin & Dispatch Portal',
            username: $user->username ?: $user->email,
            expireMinutes: (int) config('auth.passwords.users.expire', 60),
        ));

        AuthActivityLog::logEvent(
            userId: $user->id,
            identifier: $user->email,
            eventType: 'password_reset_requested',
            notes: 'User requested password reset link via Portal Sign In',
        );

        return back()->with('status', "We have emailed your password reset link to {$user->email}. Please check your inbox.");
    }
}
