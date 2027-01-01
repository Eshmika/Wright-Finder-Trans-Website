<?php

namespace Tests\Feature;

use App\Mail\DriverPortalInvitationMail;
use App\Models\AuditLog;
use App\Models\AuthActivityLog;
use App\Models\Company;
use App\Models\CompanyServiceAgreement;
use App\Models\Dispatcher;
use App\Models\DispatcherPaymentAgreement;
use App\Models\Driver;
use App\Models\DriverAccount;
use App\Models\DriverExpense;
use App\Models\DriverPaymentSetup;
use App\Models\Invoice;
use App\Models\Load;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class DriverManagementAndInvoiceTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(): User
    {
        return User::factory()->create(['role' => 'admin']);
    }

    public function test_dynamic_invoice_calculates_driver_and_dispatcher_pay_strictly_from_gross_income_before_expenses(): void
    {
        $admin = $this->createAdmin();
        $wft = Company::findOrCreateWftCompany($admin->id);

        $vehicle = Vehicle::create([
            'company_id' => $wft->id,
            'vehicle_type' => 'Semi Truck',
            'year' => 2024,
            'make' => 'Freightliner',
            'model' => 'Cascadia',
            'vin' => '1FUJGLDR9RL000501',
            'license_plate' => 'WFT501',
            'registration_state' => 'VA',
            'ownership_type' => 'Owned (Paid Off)',
            'ownership_scope' => 'wft_owned',
            'under_wft_authority' => true,
            'status' => 'Active',
        ]);

        $driver = Driver::create([
            'company_id' => $wft->id,
            'current_vehicle_id' => $vehicle->id,
            'full_legal_name' => 'John GrossTest',
            'date_of_birth' => '1988-02-10',
            'phone' => '(540) 555-0101',
            'email' => 'john.gross@wft.com',
            'address' => '100 Main St, Roanoke, VA',
            'license_number' => 'VA123456',
            'license_state' => 'VA',
            'license_category' => 'CDL',
            'license_class' => 'Class A',
            'license_expires_at' => '2029-02-10',
            'status' => 'Active',
        ]);

        DriverPaymentSetup::create([
            'driver_id' => $driver->id,
            'payment_method' => 'percentage_of_load',
            'rate_amount' => 30.00,
            'payment_frequency' => 'Weekly',
            'is_active' => true,
        ]);

        $dispatcher = Dispatcher::create([
            'company_id' => $wft->id,
            'full_legal_name' => 'Sam Dispatch',
            'phone' => '(540) 555-0199',
            'email' => 'sam.disp@wft.com',
            'address' => '200 Ops Rd, Roanoke, VA',
            'status' => 'Active',
        ]);

        DispatcherPaymentAgreement::create([
            'dispatcher_id' => $dispatcher->id,
            'payment_method' => 'percentage_of_load',
            'rate_amount' => 8.00,
            'payment_frequency' => 'Weekly',
            'is_active' => true,
        ]);

        // Gross load income = $5,000.00; Fuel expense = $1,000.00; Credit = $150.00; Deduction = $300.00
        Load::create([
            'company_id' => $wft->id,
            'driver_id' => $driver->id,
            'dispatcher_id' => $dispatcher->id,
            'vehicle_id' => $vehicle->id,
            'pickup_at' => '2026-10-12 08:00:00',
            'pickup_location' => 'Chicago, IL',
            'dropoff_at' => '2026-10-13 17:00:00',
            'dropoff_location' => 'Detroit, MI',
            'net_miles' => 300,
            'load_price' => 5000.00,
            'status' => 'Completed',
        ]);

        DriverExpense::create([
            'driver_id' => $driver->id,
            'vehicle_id' => $vehicle->id,
            'entry_type' => 'expense',
            'category' => 'gas_fuel',
            'expense_date' => '2026-10-13',
            'amount' => 1000.00,
            'who_paid' => 'Driver',
            'status' => 'Approved',
        ]);

        DriverExpense::create([
            'driver_id' => $driver->id,
            'entry_type' => 'credit',
            'category' => 'detention',
            'expense_date' => '2026-10-14',
            'amount' => 150.00,
            'who_paid' => 'Company',
            'status' => 'Approved',
        ]);

        DriverExpense::create([
            'driver_id' => $driver->id,
            'entry_type' => 'advance',
            'category' => 'cash_advance',
            'expense_date' => '2026-10-14',
            'amount' => 300.00,
            'who_paid' => 'WFT',
            'status' => 'Approved',
        ]);

        $res = $this->actingAs($admin)->post(route('admin.invoices.store'), [
            'driver_id' => $driver->id,
            'dispatcher_id' => $dispatcher->id,
            'period_start_date' => '2026-10-12',
            'period_end_date' => '2026-10-18',
            'invoice_date' => '2026-10-19',
            'payment_due_date' => '2026-10-22',
        ]);
        $res->assertRedirect();

        $invoice = Invoice::firstOrFail();
        $this->assertEquals('wft_owned_company_driver', $invoice->operating_arrangement);
        $this->assertEquals('5000.00', $invoice->gross_income);
        // CRITICAL: 30% of $5,000 = $1,500 (NOT 30% of $4,000 = $1,200!)
        $this->assertEquals('1500.00', $invoice->driver_earnings);
        // CRITICAL: 8% of $5,000 = $400 (NOT 8% of $4,000 = $320!)
        $this->assertEquals('400.00', $invoice->dispatcher_earnings);
        $this->assertEquals('1000.00', $invoice->total_fuel_expenses);
        $this->assertEquals('150.00', $invoice->total_credits);
        $this->assertEquals('300.00', $invoice->total_deductions);
        // Final driver take-home = $1,500 + $150 - $300 = $1,350.00
        $this->assertEquals('1350.00', $invoice->final_driver_settlement);

        // Updating driver pay rate to 35% MUST record Payment Rate History and NEVER alter the completed invoice!
        $this->actingAs($admin)->post(route('admin.drivers.payment.store', $driver), [
            'payment_method' => 'percentage_of_load',
            'rate_amount' => 35.00,
            'payment_frequency' => 'Weekly',
            'effective_date' => '2026-11-01',
            'change_reason' => 'Performance raise',
        ])->assertRedirect();

        $latestPay = DriverPaymentSetup::where('driver_id', $driver->id)->where('is_active', true)->firstOrFail();
        $this->assertEquals('30.00', $latestPay->previous_rate);
        $this->assertEquals('35.00', $latestPay->rate_amount);
        $this->assertEquals('Increase', $latestPay->change_type);
        $this->assertEquals('1500.00', $invoice->fresh()->driver_earnings);
    }

    public function test_three_operating_arrangements_auto_select_correct_branding_and_ownership(): void
    {
        $admin = $this->createAdmin();

        // Arrangement 2: Owner-Operator uses own vehicle under WFT authority
        $wft = Company::findOrCreateWftCompany($admin->id);
        $ooVeh = Vehicle::create([
            'company_id' => $wft->id,
            'vehicle_type' => 'Semi Truck',
            'year' => 2022,
            'make' => 'Volvo',
            'model' => 'VNL',
            'vin' => '4V4NC9EH2PN900002',
            'license_plate' => 'OO200',
            'registration_state' => 'GA',
            'ownership_type' => 'Owned (Paid Off)',
            'ownership_scope' => 'customer_owned',
            'under_wft_authority' => true,
            'status' => 'Active',
        ]);
        $ooDriver = Driver::create([
            'company_id' => $wft->id,
            'current_vehicle_id' => $ooVeh->id,
            'is_owner_operator' => true,
            'full_legal_name' => 'Elena OwnerOp',
            'date_of_birth' => '1986-05-05',
            'phone' => '(404) 555-1010',
            'email' => 'elena@oo.com',
            'address' => '12 Road, Atlanta, GA',
            'license_number' => 'GA999',
            'license_state' => 'GA',
            'license_category' => 'CDL',
            'license_class' => 'Class A',
            'license_expires_at' => '2029-05-05',
        ]);
        Load::create([
            'company_id' => $wft->id,
            'driver_id' => $ooDriver->id,
            'vehicle_id' => $ooVeh->id,
            'pickup_at' => '2026-10-12 09:00:00',
            'pickup_location' => 'Atlanta, GA',
            'dropoff_at' => '2026-10-13 15:00:00',
            'dropoff_location' => 'Dallas, TX',
            'load_price' => 4000.00,
            'status' => 'Completed',
        ]);

        $this->actingAs($admin)->post(route('admin.invoices.store'), [
            'driver_id' => $ooDriver->id,
            'period_start_date' => '2026-10-12',
            'period_end_date' => '2026-10-18',
            'invoice_date' => '2026-10-19',
            'payment_due_date' => '2026-10-22',
        ])->assertRedirect();

        $inv2 = Invoice::where('driver_id', $ooDriver->id)->firstOrFail();
        $this->assertEquals('owner_operator_wft_authority', $inv2->operating_arrangement);
        $this->assertTrue($inv2->carrier_snapshot['is_wft']);
        $this->assertStringContainsString('Owner-Operator', $inv2->vehicle_owner_label);

        // Arrangement 3: External Trucking Company under its OWN authority (NEVER displays WFT as carrier!)
        $extCo = Company::create([
            'legal_name' => 'Apex Freight Lines LLC',
            'dba_name' => 'Apex Logistics',
            'email' => 'billing@apexfreight.com',
            'phone' => '(312) 555-7777',
            'address' => '999 Lakeshore Dr, Chicago, IL',
            'owner_full_name' => 'Marcus Apex',
            'usdot_number' => '7766554',
            'mc_number' => '887766',
            'logo_google_drive_url' => 'https://drive.google.com/file/d/apexlogo/view',
            'is_wft_company' => false,
        ]);
        CompanyServiceAgreement::create([
            'company_id' => $extCo->id,
            'service_selection' => 'dispatching_only',
            'dispatching_enabled' => true,
            'dispatching_pricing_type' => 'percentage',
            'dispatching_rate_amount' => 10.00,
            'is_active' => true,
        ]);
        $extDriver = Driver::create([
            'company_id' => $extCo->id,
            'full_legal_name' => 'Carlos External',
            'date_of_birth' => '1990-01-01',
            'phone' => '(312) 555-2222',
            'email' => 'carlos@apexfreight.com',
            'address' => '55 State St, Chicago, IL',
            'license_number' => 'IL888',
            'license_state' => 'IL',
            'license_category' => 'CDL',
            'license_class' => 'Class A',
            'license_expires_at' => '2029-01-01',
        ]);
        DriverPaymentSetup::create([
            'driver_id' => $extDriver->id,
            'payment_method' => 'percentage_of_load',
            'rate_amount' => 25.00,
            'payment_frequency' => 'Weekly',
            'is_active' => true,
        ]);
        Load::create([
            'company_id' => $extCo->id,
            'driver_id' => $extDriver->id,
            'pickup_at' => '2026-10-12 08:00:00',
            'pickup_location' => 'Chicago, IL',
            'dropoff_at' => '2026-10-13 18:00:00',
            'dropoff_location' => 'Miami, FL',
            'load_price' => 6000.00,
            'status' => 'Completed',
        ]);

        $this->actingAs($admin)->post(route('admin.invoices.store'), [
            'driver_id' => $extDriver->id,
            'period_start_date' => '2026-10-12',
            'period_end_date' => '2026-10-18',
            'invoice_date' => '2026-10-19',
            'payment_due_date' => '2026-10-22',
        ])->assertRedirect();

        $inv3 = Invoice::where('driver_id', $extDriver->id)->firstOrFail();
        $this->assertEquals('external_carrier_own_authority', $inv3->operating_arrangement);
        $this->assertFalse($inv3->carrier_snapshot['is_wft']);
        $this->assertEquals('Apex Freight Lines LLC', $inv3->carrier_snapshot['legal_name']);
        $this->assertEquals('7766554', $inv3->carrier_snapshot['usdot_number']);
        $this->assertEquals('https://drive.google.com/file/d/apexlogo/view', $inv3->carrier_snapshot['logo_url']);
        // 25% Driver ($1,500) + 10% WFT Dispatching ($600) + External Carrier ($3,900) — all separate!
        $this->assertEquals('1500.00', $inv3->driver_earnings);
        $this->assertEquals('600.00', $inv3->wft_earnings);
        $this->assertEquals('3900.00', $inv3->company_earnings);
    }

    public function test_driver_portal_temp_password_isolation_gps_expenses_overlap_and_archive(): void
    {
        Mail::fake();
        $admin = $this->createAdmin();
        $initialUserCount = User::count();

        $driver = Driver::create([
            'full_legal_name' => 'Jordan Portal',
            'date_of_birth' => '1991-07-07',
            'phone' => '(404) 555-3030',
            'email' => 'jordan@driver.com',
            'address' => '77 Peachtree, Atlanta, GA',
            'license_number' => 'GA777',
            'license_state' => 'GA',
            'license_category' => 'CDL',
            'license_class' => 'Class A',
            'license_expires_at' => '2029-07-07',
            'availability_status' => 'Available',
        ]);

        // 1. Overlap prevention check
        $this->actingAs($admin)->post(route('admin.drivers.loads.store', $driver), [
            'pickup_at' => '2026-10-15 08:00:00',
            'pickup_location' => 'Atlanta, GA',
            'dropoff_at' => '2026-10-16 18:00:00',
            'dropoff_location' => 'Orlando, FL',
            'load_price' => 2000,
            'status' => 'Assigned',
        ])->assertRedirect();

        $this->actingAs($admin)->post(route('admin.drivers.loads.store', $driver), [
            'pickup_at' => '2026-10-16 10:00:00',
            'pickup_location' => 'Orlando, FL',
            'dropoff_at' => '2026-10-17 18:00:00',
            'dropoff_location' => 'Tampa, FL',
            'load_price' => 900,
            'status' => 'Assigned',
        ])->assertSessionHasErrors('pickup_at');

        // 2. Admin issues temporary password (leaving username & password blank -> auto "jordanp" + 8-digit numbers-only temp password!)
        $this->actingAs($admin)->post(route('admin.drivers.portal-account', $driver), [
            'action' => 'temp_password',
            'password' => 'NotNumbers!',
        ])->assertSessionHasErrors('password');

        $this->actingAs($admin)->post(route('admin.drivers.portal-account', $driver), [
            'action' => 'temp_password',
            'password' => '48291053',
        ])->assertRedirect();

        $this->assertEquals($initialUserCount, User::count(), 'Driver portal login must NOT create or modify Admin users table');
        $driverAccount = DriverAccount::where('driver_id', $driver->id)->firstOrFail();
        $this->assertEquals('jordanp', $driverAccount->username);
        $this->assertEquals('jordan@driver.com', $driverAccount->email);
        $this->assertTrue($driverAccount->must_change_password);
        $this->assertNotNull($driverAccount->invitation_sent_at);

        Mail::assertSent(DriverPortalInvitationMail::class, function (DriverPortalInvitationMail $mail) {
            return $mail->hasTo('jordan@driver.com')
                && $mail->account->username === 'jordanp'
                && $mail->loginUrl === route('driver.login')
                && $mail->plainPassword === '48291053'
                && $mail->mustChangePassword === true;
        });

        // Resend invitation sends a fresh auto-generated numbers-only temporary password email to the driver
        $resentPassword = null;
        $this->actingAs($admin)->post(route('admin.drivers.portal-account', $driver), [
            'action' => 'resend_invite',
            'username' => 'jordanp',
        ])->assertRedirect();
        Mail::assertSent(DriverPortalInvitationMail::class, 2);
        Mail::assertSent(DriverPortalInvitationMail::class, function (DriverPortalInvitationMail $mail) use (&$resentPassword) {
            if ($mail->actionLabel === 'Driver Portal Invitation (Resent)' && ! empty($mail->plainPassword)) {
                $resentPassword = $mail->plainPassword;

                return true;
            }

            return false;
        });
        $this->assertMatchesRegularExpression('/^\d{8}$/', (string) $resentPassword);

        // Log out Admin session so we test pure Driver session isolation
        $this->post('/logout');

        // Driver signs in at dedicated /driver/login via auto-generated USERNAME using the emailed numeric temporary password
        $this->post(route('driver.login.store'), [
            'login' => 'jordanp',
            'password' => $resentPassword,
        ])->assertRedirect(route('driver.password.force-change.show'));

        // Accessing /driver/portal before changing temp password redirects back to force-change page
        $this->get(route('driver.portal.index'))
            ->assertRedirect(route('driver.password.force-change.show'));

        // Driver completes forced first-login password change
        $this->post(route('driver.password.force-change.update'), [
            'password' => 'NewDriverPass123!',
            'password_confirmation' => 'NewDriverPass123!',
        ])->assertRedirect(route('driver.portal.index'));

        $this->assertFalse($driverAccount->fresh()->must_change_password);

        // Driver can access their own Driver Portal
        $this->get(route('driver.portal.index'))->assertOk();

        // Driver CANNOT access Admin Drivers page (strict isolation between `driver` guard and `web` Admin guard)
        $this->get(route('admin.drivers.index'))->assertRedirect(route('login'));

        // Driver logs GPS-tagged expense with pickup & drop-off destination
        $this->post(route('driver.portal.expenses.store'), [
            'category' => 'gas_fuel',
            'expense_date' => '2026-10-16',
            'amount' => 145.50,
            'pickup_destination' => 'Atlanta, GA',
            'dropoff_destination' => 'Orlando, FL',
            'gps_latitude' => 33.7490,
            'gps_longitude' => -84.3880,
        ])->assertRedirect();

        $this->assertEquals(1, DriverExpense::where('driver_id', $driver->id)->where('gps_latitude', 33.7490)->count());

        // Driver updates own profile (phone, address, emergency contact) — Full Name & Company remain strictly locked!
        $this->patch(route('driver.portal.profile.update'), [
            'full_legal_name' => 'Hacked Name Attempt',
            'company_id' => 9999,
            'phone' => '(404) 555-4141',
            'email' => 'jordan@driver.com',
            'address' => '88 Updated St, Atlanta, GA',
            'emergency_contact_name' => 'Sam Emergency',
            'emergency_contact_relationship' => 'Brother',
            'emergency_contact_phone' => '(404) 555-9999',
            'license_number' => 'GA777',
            'license_state' => 'GA',
            'license_category' => 'CDL',
            'license_class' => 'Class A',
            'license_expires_at' => '2029-07-07',
        ])->assertRedirect();

        $driver->refresh();
        $this->assertEquals('Jordan Portal', $driver->full_legal_name);
        $this->assertNull($driver->company_id);
        $this->assertEquals('(404) 555-4141', $driver->phone);
        $this->assertEquals('Sam Emergency', $driver->emergency_contact_name);

        // Driver updates own username via Driver Portal
        $this->post(route('driver.portal.credentials'), [
            'username' => 'jordan.updated',
        ])->assertRedirect();
        $this->assertEquals('jordan.updated', $driverAccount->fresh()->username);

        // Driver sends message to WFT inbox
        $this->post(route('driver.portal.messages.store'), [
            'subject' => 'Load Question',
            'body' => 'Arrived at Orlando dock.',
        ])->assertRedirect();

        // 3. Driver logs out; Admin archives driver -> driver login automatically suspended & blocked; then restores!
        $this->post(route('driver.logout'))->assertRedirect(route('driver.login'));

        $this->actingAs($admin)->patch(route('admin.drivers.status', $driver), [
            'action' => 'archive',
        ])->assertRedirect();
        $this->assertNotNull($driver->fresh()->archived_at);
        $this->assertTrue($driverAccount->fresh()->is_suspended);

        $this->post('/logout');
        $this->post(route('driver.login.store'), [
            'login' => 'jordan.updated',
            'password' => 'NewDriverPass123!',
        ])->assertSessionHasErrors('login');

        $this->actingAs($admin)->patch(route('admin.drivers.status', $driver), [
            'action' => 'restore',
        ])->assertRedirect();
        $this->assertNull($driver->fresh()->archived_at);
        $this->assertTrue(AuditLog::where('auditable_type', 'driver')->where('auditable_id', $driver->id)->count() >= 3);
        $this->assertTrue(AuthActivityLog::where('driver_account_id', $driverAccount->id)->count() >= 4);
    }
}
