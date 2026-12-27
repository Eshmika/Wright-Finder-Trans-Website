<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\AuthActivityLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ForcePasswordChangeController extends Controller
{
    public function show(): Response
    {
        return Inertia::render('Auth/ForcePasswordChange');
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $request->user();
        $user->update([
            'password' => $validated['password'],
            'must_change_password' => false,
        ]);

        AuthActivityLog::logEvent(
            userId: $user->id,
            identifier: $user->username ?: $user->email,
            eventType: 'password_changed',
            notes: 'Completed mandatory first-login temporary password change',
            performedBy: $user->id,
        );

        if ($user->isDriver()) {
            return redirect()->route('driver.portal.index')
                ->with('success', 'Your password has been updated. Welcome to the WFT Driver Portal!');
        }

        return redirect()->route('dashboard')
            ->with('success', 'Your password has been updated.');
    }
}
