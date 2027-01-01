<?php

namespace Tests\Feature;

use App\Mail\DispatcherPortalInvitationMail;
use App\Mail\PasswordResetMail;
use App\Models\Dispatcher;
use App\Models\DispatcherAccount;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class DedicatedDispatcherPortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_dispatcher_portal_account_invitation_forced_change_isolation_and_reset(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => 'admin']);
        $initialUserCount = User::count();

        $dispatcher = Dispatcher::create([
            'full_legal_name' => 'Taylor Dispatch',
            'phone' => '(404) 555-7171',
            'email' => 'taylor.disp@wft.com',
            'address' => '900 Dispatch Way, Atlanta, GA',
            'assignment_scope' => 'entire_company_fleet',
            'management_level' => 'fleet_manager',
            'permissions' => ['view_vehicles', 'view_drivers', 'manage_dispatch_operations'],
            'status' => 'Active',
        ]);

        // 1. Admin creates Dispatcher login (leaving username & password blank -> auto "taylord" + 8-digit numeric temp password!)
        $sentTempPassword = null;
        $this->actingAs($admin)->post(route('admin.dispatchers.account', $dispatcher), [
            'action' => 'create_or_update',
        ])->assertRedirect()->assertSessionHas('dispatcherCredentials');

        // Must NOT touch Admin `users` table
        $this->assertEquals($initialUserCount, User::count());

        $account = DispatcherAccount::where('dispatcher_id', $dispatcher->id)->firstOrFail();
        $this->assertEquals('taylord', $account->username);
        $this->assertTrue($account->must_change_password);

        Mail::assertSent(DispatcherPortalInvitationMail::class, function (DispatcherPortalInvitationMail $mail) use (&$sentTempPassword) {
            if ($mail->hasTo('taylor.disp@wft.com') && $mail->account->username === 'taylord') {
                $sentTempPassword = $mail->plainPassword;

                return true;
            }

            return false;
        });
        $this->assertMatchesRegularExpression('/^\d{8}$/', (string) $sentTempPassword);

        // Log out Admin session so we test strict Dispatcher session isolation
        $this->post('/logout');

        // 2. Dispatcher signs in at /dispatcher/login with username + numeric temp password -> forced password change
        $this->post(route('dispatcher.login.store'), [
            'login' => 'taylord',
            'password' => $sentTempPassword,
        ])->assertRedirect(route('dispatcher.password.force-change.show'));

        // Accessing /dispatcher/portal before changing temp password redirects back
        $this->get(route('dispatcher.portal.index'))
            ->assertRedirect(route('dispatcher.password.force-change.show'));

        // 3. Dispatcher sets personal password & customizes username
        $this->post(route('dispatcher.password.force-change.update'), [
            'username' => 'taylor.ops',
            'password' => 'DispatcherPass99!',
            'password_confirmation' => 'DispatcherPass99!',
        ])->assertRedirect(route('dispatcher.portal.index'));

        $this->assertEquals('taylor.ops', $account->fresh()->username);
        $this->assertFalse($account->fresh()->must_change_password);

        // Dispatcher can access their own dedicated Dispatcher Portal
        $this->get(route('dispatcher.portal.index'))->assertOk();

        // Dispatcher CANNOT access Admin routes (strict guard isolation!)
        $this->get(route('admin.drivers.index'))->assertRedirect(route('login'));

        // 4. Dispatcher logout + Forgot/Reset Password flow
        $this->post(route('dispatcher.logout'))->assertRedirect(route('dispatcher.login'));

        $resetUrl = null;
        $this->post(route('dispatcher.password.email'), [
            'login' => 'taylor.ops',
        ])->assertRedirect()->assertSessionHas('status');

        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$resetUrl) {
            if ($mail->hasTo('taylor.disp@wft.com') && str_contains($mail->resetUrl, '/dispatcher/reset-password/')) {
                $resetUrl = $mail->resetUrl;

                return true;
            }

            return false;
        });

        $token = basename((string) parse_url((string) $resetUrl, PHP_URL_PATH));
        $this->post(route('dispatcher.password.store'), [
            'token' => $token,
            'email' => 'taylor.disp@wft.com',
            'password' => 'ResetDispPass88!',
            'password_confirmation' => 'ResetDispPass88!',
        ])->assertRedirect(route('dispatcher.login'));

        $this->assertTrue(Hash::check('ResetDispPass88!', $account->fresh()->password));

        // 5. Admin archives dispatcher -> login suspended & blocked
        $this->actingAs($admin)->patch(route('admin.dispatchers.status', $dispatcher), [
            'action' => 'archive',
        ])->assertRedirect();
        $this->assertTrue($account->fresh()->is_suspended);

        $this->post('/logout');
        $this->post(route('dispatcher.login.store'), [
            'login' => 'taylor.ops',
            'password' => 'ResetDispPass88!',
        ])->assertSessionHasErrors('login');
    }
}
