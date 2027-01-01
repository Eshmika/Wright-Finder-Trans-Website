<?php

namespace Tests\Feature;

use App\Mail\PasswordResetMail;
use App\Models\Driver;
use App\Models\DriverAccount;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class DualPortalPasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_portal_forgot_and_reset_password_flow(): void
    {
        Mail::fake();

        $admin = User::factory()->create([
            'email' => 'admin.reset@wft.com',
            'role' => 'admin',
            'password' => Hash::make('OldAdminPass1!'),
        ]);

        $this->get(route('password.request'))->assertOk();

        $resetUrl = null;
        $this->post(route('password.email'), [
            'email' => 'admin.reset@wft.com',
        ])->assertRedirect()->assertSessionHas('status');

        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$resetUrl) {
            if ($mail->hasTo('admin.reset@wft.com')) {
                $resetUrl = $mail->resetUrl;

                return true;
            }

            return false;
        });

        $this->assertNotEmpty($resetUrl);
        $this->get($resetUrl)->assertOk();

        // Extract token from reset URL path: /reset-password/{token}?email=...
        $path = parse_url($resetUrl, PHP_URL_PATH);
        $token = basename((string) $path);

        $this->post(route('password.store'), [
            'token' => $token,
            'email' => 'admin.reset@wft.com',
            'password' => 'NewAdminPass99!',
            'password_confirmation' => 'NewAdminPass99!',
        ])->assertRedirect(route('login'))->assertSessionHas('status');

        $this->assertTrue(Hash::check('NewAdminPass99!', $admin->fresh()->password));
    }

    public function test_driver_portal_forgot_and_reset_password_flow_is_isolated_from_admin(): void
    {
        Mail::fake();

        $driver = Driver::create([
            'full_legal_name' => 'Marcus Highway',
            'date_of_birth' => '1989-04-12',
            'phone' => '(404) 555-9090',
            'email' => 'marcus@driver.com',
            'address' => '500 Freight Rd, Atlanta, GA',
            'license_number' => 'GA554433',
            'license_state' => 'GA',
            'license_category' => 'CDL',
            'license_class' => 'Class A',
            'license_expires_at' => '2029-04-12',
        ]);

        $account = DriverAccount::create([
            'driver_id' => $driver->id,
            'username' => 'marcush',
            'email' => 'marcus@driver.com',
            'password' => '12345678',
            'must_change_password' => true,
            'is_suspended' => false,
        ]);

        $this->get(route('driver.password.request'))->assertOk();

        // Driver requests reset using their USERNAME
        $resetUrl = null;
        $this->post(route('driver.password.email'), [
            'login' => 'marcush',
        ])->assertRedirect()->assertSessionHas('status');

        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$resetUrl) {
            if ($mail->hasTo('marcus@driver.com') && str_contains($mail->resetUrl, '/driver/reset-password/')) {
                $resetUrl = $mail->resetUrl;

                return true;
            }

            return false;
        });

        $this->assertNotEmpty($resetUrl);
        $this->get($resetUrl)->assertOk();

        $path = parse_url($resetUrl, PHP_URL_PATH);
        $token = basename((string) $path);

        $this->post(route('driver.password.store'), [
            'token' => $token,
            'email' => 'marcus@driver.com',
            'password' => 'NewDriverSecure99!',
            'password_confirmation' => 'NewDriverSecure99!',
        ])->assertRedirect(route('driver.login'))->assertSessionHas('status');

        $account->refresh();
        $this->assertFalse($account->must_change_password);
        $this->assertTrue(Hash::check('NewDriverSecure99!', $account->password));

        // Token cannot be reused
        $this->post(route('driver.password.store'), [
            'token' => $token,
            'email' => 'marcus@driver.com',
            'password' => 'AnotherPass99!',
            'password_confirmation' => 'AnotherPass99!',
        ])->assertSessionHasErrors('email');

        // Driver can immediately sign in with the new password
        $this->post(route('driver.login.store'), [
            'login' => 'marcush',
            'password' => 'NewDriverSecure99!',
        ])->assertRedirect(route('driver.portal.index'));
    }
}
