<?php

namespace App\Http\Controllers\Dispatcher;

use App\Http\Controllers\Controller;
use App\Models\AuthActivityLog;
use App\Models\DispatcherAccount;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DispatcherAuthController extends Controller
{
    public function showLogin(): Response|RedirectResponse
    {
        if (Auth::guard('dispatcher')->check()) {
            return redirect()->route('dispatcher.portal.index');
        }

        return Inertia::render('Dispatcher/Login', [
            'status' => session('status'),
        ]);
    }

    /**
     * Authenticate strictly against the dedicated `dispatcher` guard (`dispatcher_accounts` table),
     * completely independent of Admin `users` and `driver_accounts`.
     */
    public function login(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'login' => ['required', 'string'], // Accepts Dispatcher Username OR Email
            'password' => ['required', 'string'],
            'remember' => ['nullable', 'boolean'],
        ]);

        $identifier = trim($validated['login']);
        $isEmail = (bool) filter_var($identifier, FILTER_VALIDATE_EMAIL);

        $account = DispatcherAccount::with('dispatcher')
            ->where($isEmail ? 'email' : 'username', $isEmail ? strtolower($identifier) : $identifier)
            ->first();

        if (! $account || ! Hash::check($validated['password'], $account->password)) {
            AuthActivityLog::logEvent(
                userId: null,
                identifier: $identifier,
                eventType: 'login_failed',
                notes: 'Invalid dispatcher portal credentials',
                performedBy: null,
                driverAccountId: null,
                dispatcherAccountId: $account?->id,
            );

            throw ValidationException::withMessages([
                'login' => 'Invalid dispatcher username/email or password.',
            ]);
        }

        if ($account->is_suspended || ($account->dispatcher && ($account->dispatcher->archived_at !== null || $account->dispatcher->status === 'Suspended'))) {
            AuthActivityLog::logEvent(
                userId: null,
                identifier: $identifier,
                eventType: 'login_failed',
                notes: 'Blocked login attempt on suspended or archived dispatcher account',
                performedBy: null,
                driverAccountId: null,
                dispatcherAccountId: $account->id,
            );

            throw ValidationException::withMessages([
                'login' => 'Your dispatcher portal account is suspended or archived. Please contact Wright Finder Trans Admin.',
            ]);
        }

        Auth::guard('dispatcher')->login($account, $request->boolean('remember'));
        $request->session()->regenerate();

        $account->forceFill([
            'last_login_at' => now(),
            'last_login_ip' => $request->ip(),
        ])->save();

        AuthActivityLog::logEvent(
            userId: null,
            identifier: $account->username,
            eventType: 'login_success',
            notes: 'Dispatcher signed in via dedicated dispatcher portal',
            performedBy: null,
            driverAccountId: null,
            dispatcherAccountId: $account->id,
        );

        if ($account->must_change_password) {
            return redirect()->route('dispatcher.password.force-change.show');
        }

        return redirect()->route('dispatcher.portal.index');
    }

    public function showForcePasswordChange(): Response|RedirectResponse
    {
        /** @var DispatcherAccount|null $account */
        $account = Auth::guard('dispatcher')->user();
        if (! $account) {
            return redirect()->route('dispatcher.login');
        }

        return Inertia::render('Dispatcher/ForcePasswordChange', [
            'dispatcherName' => $account->dispatcher?->full_legal_name ?? $account->username,
            'username' => $account->username,
        ]);
    }

    public function updateForcePasswordChange(Request $request): RedirectResponse
    {
        /** @var DispatcherAccount $account */
        $account = Auth::guard('dispatcher')->user();

        $validated = $request->validate([
            'username' => [
                'nullable',
                'string',
                'max:80',
                'regex:/^[A-Za-z0-9._-]+$/',
                Rule::unique('dispatcher_accounts', 'username')->ignore($account->id),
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
            notes: 'Dispatcher completed required first-login temporary password change',
            performedBy: null,
            driverAccountId: null,
            dispatcherAccountId: $account->id,
        );

        return redirect()->route('dispatcher.portal.index')
            ->with('success', 'Your login credentials are set! Welcome to the Wright Finder Trans Dispatcher Portal.');
    }

    public function logout(Request $request): RedirectResponse
    {
        /** @var DispatcherAccount|null $account */
        $account = Auth::guard('dispatcher')->user();
        if ($account) {
            AuthActivityLog::logEvent(
                userId: null,
                identifier: $account->username,
                eventType: 'logout',
                notes: 'Dispatcher signed out of dispatcher portal',
                performedBy: null,
                driverAccountId: null,
                dispatcherAccountId: $account->id,
            );
        }

        Auth::guard('dispatcher')->logout();
        $request->session()->regenerateToken();

        return redirect()->route('dispatcher.login')
            ->with('status', 'You have been signed out of the Dispatcher Portal.');
    }
}
