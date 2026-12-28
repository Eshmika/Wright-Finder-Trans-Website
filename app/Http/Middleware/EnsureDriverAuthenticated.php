<?php

namespace App\Http\Middleware;

use App\Models\DriverAccount;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureDriverAuthenticated
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! Auth::guard('driver')->check()) {
            return redirect()->route('driver.login');
        }

        /** @var DriverAccount $account */
        $account = Auth::guard('driver')->user();

        if ($account->is_suspended || ($account->driver && $account->driver->archived_at !== null)) {
            Auth::guard('driver')->logout();

            return redirect()->route('driver.login')->withErrors([
                'login' => 'Your driver portal account has been suspended or archived.',
            ]);
        }

        if (
            $account->must_change_password
            && ! $request->routeIs('driver.password.force-change.*')
            && ! $request->routeIs('driver.logout')
        ) {
            return redirect()->route('driver.password.force-change.show');
        }

        return $next($request);
    }
}
