<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user) {
            return redirect()->route('login');
        }

        $role = $user->role ?? 'admin';
        if (! in_array($role, $roles, true)) {
            if ($user->isDriver()) {
                return redirect()->route('driver.portal.index');
            }
            abort(403, 'You do not have permission to access this area.');
        }

        return $next($request);
    }
}
