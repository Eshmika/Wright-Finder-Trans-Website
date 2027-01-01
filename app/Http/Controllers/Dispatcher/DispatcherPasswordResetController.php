<?php

namespace App\Http\Controllers\Dispatcher;

use App\Http\Controllers\Controller;
use App\Mail\PasswordResetMail;
use App\Models\AuthActivityLog;
use App\Models\DispatcherAccount;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DispatcherPasswordResetController extends Controller
{
    private const TOKEN_EXPIRE_MINUTES = 60;

    private function tokenKey(string $email): string
    {
        return 'dispatcher:'.strtolower(trim($email));
    }

    public function showForgot(): Response
    {
        return Inertia::render('Dispatcher/ForgotPassword', [
            'status' => session('status'),
        ]);
    }

    public function sendResetLink(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'login' => ['required', 'string', 'max:255'],
        ]);

        $identifier = trim($validated['login']);
        $isEmail = (bool) filter_var($identifier, FILTER_VALIDATE_EMAIL);

        $account = DispatcherAccount::with('dispatcher')
            ->where($isEmail ? 'email' : 'username', $isEmail ? strtolower($identifier) : $identifier)
            ->first();

        if (! $account) {
            throw ValidationException::withMessages([
                'login' => 'We could not find a Dispatcher Portal account with that email or username.',
            ]);
        }

        if ($account->is_suspended || ($account->dispatcher && ($account->dispatcher->archived_at !== null || $account->dispatcher->status === 'Suspended'))) {
            throw ValidationException::withMessages([
                'login' => 'This Dispatcher Portal account is suspended or archived. Please contact Wright Finder Trans Admin.',
            ]);
        }

        $plainToken = Str::random(64);
        $key = $this->tokenKey($account->email);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $key],
            [
                'token' => Hash::make($plainToken),
                'created_at' => now(),
            ]
        );

        $resetUrl = route('dispatcher.password.reset', [
            'token' => $plainToken,
            'email' => $account->email,
        ]);

        Mail::to($account->email)->send(new PasswordResetMail(
            recipientName: $account->dispatcher?->full_legal_name ?? $account->username,
            resetUrl: $resetUrl,
            portalName: 'Wright Finder Trans Dispatcher Portal',
            username: $account->username,
            expireMinutes: self::TOKEN_EXPIRE_MINUTES,
        ));

        AuthActivityLog::logEvent(
            userId: null,
            identifier: $account->username,
            eventType: 'password_reset_requested',
            notes: "Dispatcher requested password reset link (emailed to {$account->email})",
            performedBy: null,
            driverAccountId: null,
            dispatcherAccountId: $account->id,
        );

        return back()->with('status', "We have emailed your Dispatcher Portal password reset link to {$account->email}. Please check your inbox.");
    }

    public function showReset(Request $request, string $token): Response
    {
        return Inertia::render('Dispatcher/ResetPassword', [
            'token' => $token,
            'email' => (string) $request->query('email', ''),
        ]);
    }

    public function reset(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $email = strtolower(trim($validated['email']));
        $key = $this->tokenKey($email);

        $record = DB::table('password_reset_tokens')->where('email', $key)->first();

        if (! $record || ! Hash::check($validated['token'], $record->token)) {
            throw ValidationException::withMessages([
                'email' => 'This password reset link is invalid or has already been used.',
            ]);
        }

        if ($record->created_at && Carbon::parse($record->created_at)->addMinutes(self::TOKEN_EXPIRE_MINUTES)->isPast()) {
            DB::table('password_reset_tokens')->where('email', $key)->delete();
            throw ValidationException::withMessages([
                'email' => 'This password reset link has expired. Please request a new one.',
            ]);
        }

        $account = DispatcherAccount::where('email', $email)->first();
        if (! $account) {
            throw ValidationException::withMessages([
                'email' => 'Dispatcher Portal account not found.',
            ]);
        }

        $account->forceFill([
            'password' => $validated['password'],
            'must_change_password' => false,
            'remember_token' => Str::random(60),
        ])->save();

        DB::table('password_reset_tokens')->where('email', $key)->delete();

        AuthActivityLog::logEvent(
            userId: null,
            identifier: $account->username,
            eventType: 'password_reset_completed',
            notes: 'Dispatcher reset password via emailed reset link',
            performedBy: null,
            driverAccountId: null,
            dispatcherAccountId: $account->id,
        );

        return redirect()->route('dispatcher.login')
            ->with('status', 'Your Dispatcher Portal password has been reset! Sign in below with your new password.');
    }
}
