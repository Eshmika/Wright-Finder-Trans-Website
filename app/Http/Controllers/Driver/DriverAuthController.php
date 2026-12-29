<?php

namespace App\Http\Controllers\Driver;

use App\Http\Controllers\Controller;
use App\Models\AuthActivityLog;
use App\Models\DriverAccount;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DriverAuthController extends Controller
{
    public function showLogin(): Response|RedirectResponse
    {
        if (Auth::guard('driver')->check()) {
            return redirect()->route('driver.portal.index');
        }

        return Inertia::render('Driver/Login', [
            'status' => session('status'),
        ]);
    }

    /**
     * Authenticate strictly against the dedicated `driver` guard (`driver_accounts` table),
     * completely independent of Admin `users`.
     */
    public function login(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'login' => ['required', 'string'], // Accepts Driver Username OR Driver Email
            'password' => ['required', 'string'],
            'remember' => ['nullable', 'boolean'],
        ]);

        $identifier = trim($validated['login']);
        $isEmail = (bool) filter_var($identifier, FILTER_VALIDATE_EMAIL);

        $account = DriverAccount::with('driver')
            ->where($isEmail ? 'email' : 'username', $isEmail ? strtolower($identifier) : $identifier)
            ->first();

        if (! $account || ! Hash::check($validated['password'], $account->password)) {
            AuthActivityLog::logEvent(
                userId: null,
                identifier: $identifier,
                eventType: 'login_failed',
                notes: 'Invalid driver portal credentials',
                performedBy: null,
                driverAccountId: $account?->id,
            );

            throw ValidationException::withMessages([
                'login' => 'Invalid driver username/email or password.',
            ]);
        }

        if ($account->is_suspended || ($account->driver && ($account->driver->archived_at !== null || $account->driver->status === 'Suspended'))) {
            AuthActivityLog::logEvent(
                userId: null,
                identifier: $identifier,
                eventType: 'login_failed',
                notes: 'Blocked login attempt on suspended or archived driver account',
                performedBy: null,
                driverAccountId: $account->id,
            );

            throw ValidationException::withMessages([
                'login' => 'Your driver portal account is suspended or archived. Please contact Wright Finder Trans Admin.',
            ]);
        }

        Auth::guard('driver')->login($account, $request->boolean('remember'));
        $request->session()->regenerate();

        $account->forceFill([
            'last_login_at' => now(),
            'last_login_ip' => $request->ip(),
        ])->save();

        AuthActivityLog::logEvent(
            userId: null,
            identifier: $account->username,
            eventType: 'login_success',
            notes: 'Driver signed in via dedicated driver portal',
            performedBy: null,
            driverAccountId: $account->id,
        );

        if ($account->must_change_password) {
            return redirect()->route('driver.password.force-change.show');
        }

        return redirect()->route('driver.portal.index');
    }

    public function showForcePasswordChange(Request $request): Response|RedirectResponse
    {
        /** @var DriverAccount|null $account */
        $account = Auth::guard('driver')->user();
        if (! $account) {
            return redirect()->route('driver.login');
        }

        return Inertia::render('Driver/ForcePasswordChange', [
            'driverName' => $account->driver?->full_legal_name ?? $account->username,
            'username' => $account->username,
        ]);
    }

    public function updateForcePasswordChange(Request $request): RedirectResponse
    {
        /** @var DriverAccount $account */
        $account = Auth::guard('driver')->user();

        $validated = $request->validate([
            'username' => [
                'nullable',
                'string',
                'max:80',
                'regex:/^[A-Za-z0-9._-]+$/',
                Rule::unique('driver_accounts', 'username')->ignore($account->id),
            ],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $updates = [
            'password' => $validated['password'],
            'must_change_password' => false,
        ];

        if (! empty($validated['username']) && $validated['username'] !== $account->username) {
            $updates['username'] = $validated['username'];
        }

        $account->update($updates);

        AuthActivityLog::logEvent(
            userId: null,
            identifier: $account->username,
            eventType: 'password_changed',
            notes: 'Driver completed required first-login temporary password change',
            performedBy: null,
            driverAccountId: $account->id,
        );

        return redirect()->route('driver.portal.index')
            ->with('success', 'Your login credentials are set! Welcome to the Wright Finder Trans Driver Portal.');
    }

    public function logout(Request $request): RedirectResponse
    {
        /** @var DriverAccount|null $account */
        $account = Auth::guard('driver')->user();
        if ($account) {
            AuthActivityLog::logEvent(
                userId: null,
                identifier: $account->username,
                eventType: 'logout',
                notes: 'Driver signed out of driver portal',
                performedBy: null,
                driverAccountId: $account->id,
            );
        }

        Auth::guard('driver')->logout();
        $request->session()->regenerateToken();

        return redirect()->route('driver.login')
            ->with('status', 'You have been signed out of the Driver Portal.');
    }
}
