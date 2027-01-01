<?php

namespace App\Http\Middleware;

use App\Models\DispatcherAccount;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureDispatcherAuthenticated
{
    /**
     * Protect all `/dispatcher/portal/*` routes strictly using the dedicated `dispatcher` guard
     * (`dispatcher_accounts` table — completely isolated from Admin `users` and `driver_accounts`).
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (! Auth::guard('dispatcher')->check()) {
            return redirect()->route('dispatcher.login');
        }

        /** @var DispatcherAccount $account */
        $account = Auth::guard('dispatcher')->user();
        $dispatcher = $account->dispatcher;

        if ($account->is_suspended || ($dispatcher && ($dispatcher->archived_at !== null || $dispatcher->status === 'Suspended'))) {
            Auth::guard('dispatcher')->logout();
            $request->session()->regenerateToken();

            return redirect()->route('dispatcher.login')
                ->withErrors(['login' => 'Your Dispatcher Portal account has been suspended or archived. Please contact Wright Finder Trans Admin.']);
        }

        if (
            $account->must_change_password
            && ! $request->routeIs('dispatcher.password.force-change.*')
            && ! $request->routeIs('dispatcher.logout')
        ) {
            return redirect()->route('dispatcher.password.force-change.show');
        }

        return $next($request);
    }
}
