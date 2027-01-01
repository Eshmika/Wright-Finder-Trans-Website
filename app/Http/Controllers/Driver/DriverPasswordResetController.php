<?php

namespace App\Http\Controllers\Driver;

use App\Http\Controllers\Controller;
use App\Mail\PasswordResetMail;
use App\Models\AuthActivityLog;
use App\Models\DriverAccount;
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

class DriverPasswordResetController extends Controller
{
    private const TOKEN_EXPIRE_MINUTES = 60;

    private function tokenKey(string $email): string
    {
        return 'driver:'.strtolower(trim($email));
    }

    public function showForgot(): Response
    {
        return Inertia::render('Driver/ForgotPassword', [
            'status' => session('status'),
        ]);
    }

    /**
     * Send a password reset link email for a dedicated Driver Portal account (`driver_accounts`).
     * Accepts either Driver Username or Driver Email.
     */
    public function sendResetLink(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'login' => ['required', 'string', 'max:255'],
        ]);

        $identifier = trim($validated['login']);
        $isEmail = (bool) filter_var($identifier, FILTER_VALIDATE_EMAIL);

        $account = DriverAccount::with('driver')
            ->where($isEmail ? 'email' : 'username', $isEmail ? strtolower($identifier) : $identifier)
            ->first();

        if (! $account) {
            throw ValidationException::withMessages([
                'login' => 'We could not find a Driver Portal account with that email or username.',
            ]);
        }

        if ($account->is_suspended || ($account->driver && ($account->driver->archived_at !== null || $account->driver->status === 'Suspended'))) {
            throw ValidationException::withMessages([
                'login' => 'This Driver Portal account is suspended or archived. Please contact Wright Finder Trans Admin.',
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

        $resetUrl = route('driver.password.reset', [
            'token' => $plainToken,
            'email' => $account->email,
        ]);

        Mail::to($account->email)->send(new PasswordResetMail(
            recipientName: $account->driver?->full_legal_name ?? $account->username,
            resetUrl: $resetUrl,
            portalName: 'Wright Finder Trans Driver Portal',
            username: $account->username,
            expireMinutes: self::TOKEN_EXPIRE_MINUTES,
        ));

        AuthActivityLog::logEvent(
            userId: null,
            identifier: $account->username,
            eventType: 'password_reset_requested',
            notes: "Driver requested password reset link (emailed to {$account->email})",
            performedBy: null,
            driverAccountId: $account->id,
        );

        return back()->with('status', "We have emailed your Driver Portal password reset link to {$account->email}. Please check your inbox.");
    }

    public function showReset(Request $request, string $token): Response
    {
        return Inertia::render('Driver/ResetPassword', [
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

        $account = DriverAccount::where('email', $email)->first();
        if (! $account) {
            throw ValidationException::withMessages([
                'email' => 'Driver Portal account not found.',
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
            notes: 'Driver reset password via emailed reset link',
            performedBy: null,
            driverAccountId: $account->id,
        );

        return redirect()->route('driver.login')
            ->with('status', 'Your Driver Portal password has been reset! Sign in below with your new password.');
    }
}
