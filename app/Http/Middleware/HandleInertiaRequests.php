<?php

namespace App\Http\Middleware;

use App\Models\PortalNotification;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'username' => $user->username,
                    'email' => $user->email,
                    'role' => $user->role ?? 'admin',
                    'is_admin' => $user->isAdmin(),
                    'is_driver' => $user->isDriver(),
                    'is_dispatcher' => $user->isDispatcher(),
                    'must_change_password' => (bool) $user->must_change_password,
                    'permissions' => $user->permissions ?? [],
                    'unread_notifications' => PortalNotification::where('user_id', $user->id)
                        ->whereNull('read_at')
                        ->count(),
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'generatedUploadLink' => fn () => $request->session()->get('generatedUploadLink'),
            ],
        ];
    }
}
