<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\CompanyExpensePreference;
use App\Models\CompanyServiceAgreement;
use App\Models\Dispatcher;
use App\Models\DispatcherAssignment;
use App\Models\DispatcherPaymentAgreement;
use App\Models\Driver;
use App\Models\DriverPaymentSetup;
use App\Models\RegistrationDraft;
use App\Models\RegistrationSubmission;
use App\Models\Trailer;
use App\Models\TrailerFinancialRecord;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleFinancialRecord;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationSystemTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(): User
    {
        return User::factory()->create([
            'role' => 'admin',
            'permissions' => null,
        ]);
    }

    public function test_full_six_step_trucking_business_registration_saves_strictly_separated_records(): void
    {
        $admin = $this->createAdmin();

        $existingDispatcher = Dispatcher::create([
            'full_legal_name' => 'Alex Dispatcher',
            'phone' => '(404) 555-2211',
            'email' => 'alex.disp@example.com',
            'address' => '100 Dispatch Way, Atlanta, GA',
            'assignment_scope' => 'specific_vehicles',
            'management_level' => 'standard_dispatcher',
            'permissions' => ['view_vehicles', 'view_drivers'],
            'registration_status' => 'Approved',
            'status' => 'Active',
        ]);

        $response = $this->actingAs($admin)->post(route('admin.registration.business.store'), [
            'legal_name' => 'Sample Trucking LLC',
            'dba_name' => 'Sample Logistics',
            'email' => 'owner@sampletrucking.com',
            'phone' => '(404) 555-1234',
            'address' => '123 Freight Ave, Atlanta, GA 30301',
            'owner_full_name' => 'John Doe',
            'usdot_number' => '9988776',
            'mc_number' => '554433',

            // Step 3: Vehicles & Trailers with completely different ownership arrangements
            'vehicles' => [
                [
                    'unit_number' => 'TRK-01',
                    'vehicle_type' => 'Semi Truck',
                    'year' => 2022,
                    'make' => 'Freightliner',
                    'model' => 'Cascadia',
                    'vin' => '1FUJGLDR2NL123456',
                    'license_plate' => 'ABC1234',
                    'registration_state' => 'GA',
                    'status' => 'Active',
                    'ownership_type' => 'Financed',
                    'financial' => [
                        'lender_or_company' => 'ABC Truck Finance',
                        'payment_amount' => '1600.00',
                        'payment_frequency' => 'Monthly',
                        'start_date' => '2026-01-01',
                        'payment_due_date' => '2026-12-01',
                    ],
                    'has_trailer' => true,
                    'trailer' => [
                        'trailer_reference_id' => 'TR-AMZ-1',
                        'year' => 2023,
                        'make' => 'Wabash',
                        'model' => '53 Dry Van',
                        'license_plate' => 'AMZ999',
                        'ownership_type' => 'Provided by Another Company',
                        'provider_name' => 'Amazon',
                        'provider_trailer_id' => 'AMZ-7845',
                        'pickup_date' => '2026-11-01',
                        'provider_reference_number' => 'REF-12345',
                    ],
                ],
                [
                    'unit_number' => 'TRK-02',
                    'vehicle_type' => 'Box Truck',
                    'year' => 2021,
                    'make' => 'Isuzu',
                    'model' => 'NPR',
                    'vin' => '2FUJGLDR2NL654321',
                    'license_plate' => 'BOX5678',
                    'registration_state' => 'TX',
                    'status' => 'Under Repair',
                    'ownership_type' => 'Owned (Paid Off)',
                    'has_trailer' => true,
                    'trailer' => [
                        'trailer_reference_id' => 'TR-002',
                        'year' => 2021,
                        'make' => 'Great Dane',
                        'model' => 'Reefer',
                        'license_plate' => 'TR5678',
                        'ownership_type' => 'Leased',
                        'financial' => [
                            'lender_or_company' => 'Ryder Trailer Lease',
                            'payment_amount' => '750.00',
                            'payment_frequency' => 'Monthly',
                            'start_date' => '2026-01-01',
                            'end_date' => '2026-12-31',
                            'payment_due_date' => '2026-12-15',
                        ],
                    ],
                ],
            ],

            // Step 4: Initial Drivers (Owner also linked as a driver)
            'drivers' => [
                [
                    'is_business_owner' => true,
                    'assigned_vehicle_index' => '0',
                    'full_legal_name' => 'John Doe',
                    'date_of_birth' => '1985-04-12',
                    'phone' => '(404) 555-1234',
                    'email' => 'john.driver@sampletrucking.com',
                    'address' => '123 Freight Ave, Atlanta, GA 30301',
                    'license_number' => 'D123456789',
                    'license_state' => 'GA',
                    'license_category' => 'CDL',
                    'license_class' => 'Class A',
                    'endorsements' => ['T'],
                    'license_expires_at' => '2029-04-12',
                    'medical_card_expires_at' => '2028-04-12',
                    'setup_payment' => true,
                    'payment_method' => 'percentage_of_load',
                    'rate_amount' => '70',
                    'payment_frequency' => 'Weekly',
                ],
            ],

            // Step 5: Payment Options (strictly separated)
            'payment_options' => [
                'dispatching_enabled' => true,
                'dispatching_pricing_type' => 'percentage',
                'dispatching_rate_amount' => '10',
                'dispatching_billing_frequency' => 'Weekly',
                'dispatching_due_date_mode' => 'first_load',

                'business_mgmt_enabled' => true,
                'business_mgmt_pricing_type' => 'flat_fee',
                'business_mgmt_rate_amount' => '250.00',
                'business_mgmt_billing_frequency' => 'Monthly',
                'business_mgmt_due_date_mode' => 'set_now',
                'business_mgmt_invoice_due_date' => '2026-12-30',

                'managed_vehicle_indices' => [0],
                'managed_trailer_indices' => [1],

                'expenses' => [
                    'fuel_gas' => [
                        'enabled' => true,
                        'payment_frequency' => 'Weekly',
                        'due_date_mode' => 'first_load',
                    ],
                    'insurance' => [
                        'enabled' => true,
                        'payment_frequency' => 'Monthly',
                        'due_date_mode' => 'set_now',
                        'payment_due_date' => '2026-12-28',
                    ],
                ],

                'additional_services' => ['load_insurance', 'factoring_support'],
                'payment_methods' => ['Zelle', 'Credit Card'],
                'billing_frequency' => 'Weekly',
                'billing_contact' => 'John Doe',

                'dispatcher_mode' => 'now',
                'dispatcher_id' => $existingDispatcher->id,
                'dispatcher_vehicle_index' => '0',
                'dispatcher_payment_method' => 'percentage_of_load',
                'dispatcher_rate_amount' => '5',
                'dispatcher_payment_frequency' => 'Weekly',
            ],
        ]);

        $response->assertRedirect();

        $company = Company::where('usdot_number', '9988776')->firstOrFail();
        $this->assertEquals('Pending Documents', $company->registration_status);

        // 2 Vehicles + 2 Trailers with unique UIDs
        $this->assertEquals(2, Vehicle::where('company_id', $company->id)->count());
        $this->assertEquals(2, Trailer::where('company_id', $company->id)->count());

        // Truck 1 is Financed + WFT managed via Fleet Management without re-entering data
        $truck1 = Vehicle::where('vin', '1FUJGLDR2NL123456')->firstOrFail();
        $this->assertTrue($truck1->wft_manages_payment);
        $this->assertEquals(1, VehicleFinancialRecord::where('vehicle_id', $truck1->id)->where('wft_managed', true)->count());

        // Amazon external trailer MUST NOT have a financial loan record or be marked WFT-owned
        $amazonTrailer = Trailer::where('provider_trailer_id', 'AMZ-7845')->firstOrFail();
        $this->assertTrue($amazonTrailer->is_external_provider);
        $this->assertEquals('external_provider', $amazonTrailer->ownership_scope);
        $this->assertFalse($amazonTrailer->wft_manages_payment);
        $this->assertEquals(0, TrailerFinancialRecord::where('trailer_id', $amazonTrailer->id)->count());

        // Leased trailer DOES have its own separate financial record & WFT-managed flag
        $leasedTrailer = Trailer::where('trailer_reference_id', 'TR-002')->firstOrFail();
        $this->assertFalse($leasedTrailer->is_external_provider);
        $this->assertTrue($leasedTrailer->wft_manages_payment);
        $this->assertEquals(1, TrailerFinancialRecord::where('trailer_id', $leasedTrailer->id)->where('wft_managed', true)->count());

        // Owner linked as driver without duplicate person
        $driver = Driver::where('email', 'john.driver@sampletrucking.com')->firstOrFail();
        $this->assertTrue($driver->is_business_owner);
        $this->assertEquals($company->id, $driver->owner_company_id);
        $this->assertEquals($truck1->id, $driver->current_vehicle_id);

        // Strictly separated financial tables:
        // 1. WFT Service Agreement
        $agreement = CompanyServiceAgreement::where('company_id', $company->id)->firstOrFail();
        $this->assertEquals('both', $agreement->service_selection);
        $this->assertEquals(['Zelle', 'Credit Card'], $agreement->payment_methods);

        // 2. Per-expense preferences
        $this->assertEquals(2, CompanyExpensePreference::where('company_id', $company->id)->count());

        // 3. Separate Driver Payment
        $this->assertEquals(1, DriverPaymentSetup::where('driver_id', $driver->id)->where('rate_amount', 70)->count());

        // 4. Separate Dispatcher Assignment & Payment Agreement
        $this->assertEquals(1, DispatcherAssignment::where('dispatcher_id', $existingDispatcher->id)->where('company_id', $company->id)->count());
        $this->assertEquals(1, DispatcherPaymentAgreement::where('dispatcher_id', $existingDispatcher->id)->where('rate_amount', 5)->count());

        // Sent to Admin Review Queue
        $this->assertMatchesRegularExpression('/^WFT-\d{4}$/', $company->company_uid);
        $this->assertMatchesRegularExpression('/^Reg-\d{4}$/', $truck1->vehicle_uid);
        $this->assertMatchesRegularExpression('/^Drv-\d{4}$/', $driver->driver_uid);
        $submission = RegistrationSubmission::where('company_id', $company->id)->firstOrFail();
        $this->assertEquals('trucking_business', $submission->registration_type);
        $this->assertEquals('Pending Documents', $submission->status);

        // Admin requests missing information with only message (no recipient_email) -> must succeed & generate upload link
        $this->actingAs($admin)->post(route('admin.registration.reviews.request-info', $submission), [
            'message' => 'Please upload your W-9 and MC Authority.',
        ])->assertRedirect()->assertSessionHas('generatedUploadLink');
    }

    public function test_wft_vehicle_only_and_wft_vehicle_plus_driver_workflows(): void
    {
        $admin = $this->createAdmin();

        // 1. WFT Vehicle Only (no driver)
        $resOnly = $this->actingAs($admin)->post(route('admin.registration.wft.store'), [
            'wft_mode' => 'wft_vehicle_only',
            'vehicles' => [
                [
                    'vehicle_type' => 'Sprinter Van',
                    'year' => 2024,
                    'make' => 'Mercedes-Benz',
                    'model' => 'Sprinter 2500',
                    'vin' => 'W1Y4EBVY2RT000111',
                    'license_plate' => 'WFT100',
                    'registration_state' => 'GA',
                    'status' => 'Active',
                    'ownership_type' => 'Owned (Paid Off)',
                ],
            ],
            'payment_options' => [
                'dispatching_enabled' => true,
                'dispatching_pricing_type' => 'percentage',
                'dispatching_rate_amount' => '15',
                'dispatching_billing_frequency' => 'Weekly',
                'payment_methods' => ['Zelle'],
            ],
        ]);
        $resOnly->assertRedirect();

        $van = Vehicle::where('vin', 'W1Y4EBVY2RT000111')->firstOrFail();
        $this->assertEquals('wft_owned', $van->ownership_scope);
        $this->assertTrue($van->under_wft_authority);
        $this->assertNotNull($van->company_id);

        // WFT-owned vehicle automatically gets full expense tracking
        $this->assertEquals(
            count(CompanyExpensePreference::EXPENSE_TYPES),
            CompanyExpensePreference::where('vehicle_id', $van->id)->count()
        );

        // 2. WFT Vehicle + Driver with CDL check (non-CDL on Semi Truck must fail!)
        $resBlocked = $this->actingAs($admin)->post(route('admin.registration.wft.store'), [
            'wft_mode' => 'wft_vehicle_driver',
            'vehicles' => [
                [
                    'vehicle_type' => 'Semi Truck',
                    'year' => 2023,
                    'make' => 'Volvo',
                    'model' => 'VNL',
                    'vin' => '4V4NC9EH2PN000222',
                    'license_plate' => 'WFT200',
                    'registration_state' => 'GA',
                    'status' => 'Active',
                    'ownership_type' => 'Leased',
                ],
            ],
            'driver' => [
                'full_legal_name' => 'Regular License Driver',
                'date_of_birth' => '1990-01-01',
                'phone' => '(404) 555-7777',
                'email' => 'regdriver@example.com',
                'address' => '55 Road St, Atlanta, GA',
                'license_number' => 'REG123',
                'license_state' => 'GA',
                'license_category' => 'Driver License',
                'license_class' => 'Regular',
                'license_expires_at' => '2029-01-01',
            ],
        ]);
        $resBlocked->assertSessionHasErrors('driver.license_category');
    }

    public function test_dispatcher_registration_and_admin_only_approval_boundary(): void
    {
        $admin = $this->createAdmin();

        $res = $this->actingAs($admin)->post(route('admin.registration.dispatcher.store'), [
            'full_legal_name' => 'Taylor Dispatch',
            'phone' => '(404) 555-9090',
            'email' => 'taylor@wft.com',
            'address' => '700 Ops Blvd, Atlanta, GA',
            'setup_payment' => true,
            'payment_method' => 'fixed_weekly',
            'rate_amount' => '1000.00',
            'payment_frequency' => 'Weekly',
            'assignment_scope' => 'entire_company_fleet',
            'management_level' => 'fleet_manager',
            'permissions' => ['view_vehicles', 'manage_dispatch_operations'],
            'create_user_account' => true,
            'account_password' => 'SecretPass123!',
            'activate_immediately' => false,
        ]);
        $res->assertRedirect();

        $dispatcher = Dispatcher::where('email', 'taylor@wft.com')->firstOrFail();
        $this->assertMatchesRegularExpression('/^Dsp-\d{4}$/', $dispatcher->dispatcher_uid);
        $this->assertNotNull($dispatcher->user_id);

        $dispatcherUser = User::findOrFail($dispatcher->user_id);
        $this->assertEquals('dispatcher', $dispatcherUser->role);

        $submission = RegistrationSubmission::where('dispatcher_id', $dispatcher->id)->firstOrFail();
        $this->assertEquals('Pending Review', $submission->status);

        // Dispatcher MUST NOT be able to approve registrations (403 Forbidden)
        $this->actingAs($dispatcherUser)
            ->post(route('admin.registration.reviews.approve', $submission))
            ->assertForbidden();

        // Admin CAN approve the registration
        $this->actingAs($admin)
            ->post(route('admin.registration.reviews.approve', $submission))
            ->assertRedirect();

        $this->assertEquals('Approved', $submission->fresh()->status);
        $this->assertEquals('Approved', $dispatcher->fresh()->registration_status);
    }

    public function test_save_for_later_draft_and_effective_dated_payment_history(): void
    {
        $admin = $this->createAdmin();

        // Save draft
        $this->actingAs($admin)->post(route('admin.registration.drafts.save'), [
            'registration_type' => 'trucking_business',
            'title' => 'Half-Done Carrier LLC',
            'current_step' => 3,
            'payload' => ['legal_name' => 'Half-Done Carrier LLC'],
        ])->assertRedirect(route('admin.registration.index'));

        $draft = RegistrationDraft::firstOrFail();
        $this->assertStringStartsWith('DRAFT-', $draft->draft_uid);
        $this->assertEquals(3, $draft->current_step);

        // Effective-dated dispatcher pay change preserves old agreement
        $dispatcher = Dispatcher::create([
            'full_legal_name' => 'Morgan Dispatch',
            'phone' => '(404) 555-3333',
            'email' => 'morgan@wft.com',
            'address' => '10 Main St',
        ]);

        $this->actingAs($admin)->post(route('admin.dispatchers.payment-agreements.store', $dispatcher), [
            'payment_method' => 'fixed_weekly',
            'rate_amount' => 900,
            'payment_frequency' => 'Weekly',
            'effective_date' => '2026-01-01',
        ])->assertRedirect();

        $this->actingAs($admin)->post(route('admin.dispatchers.payment-agreements.store', $dispatcher), [
            'payment_method' => 'fixed_weekly',
            'rate_amount' => 1150,
            'payment_frequency' => 'Weekly',
            'effective_date' => '2026-06-01',
        ])->assertRedirect();

        // Both records exist (history preserved, old rate closed with effective_end_date)
        $this->assertEquals(2, DispatcherPaymentAgreement::where('dispatcher_id', $dispatcher->id)->count());
        $old = DispatcherPaymentAgreement::where('dispatcher_id', $dispatcher->id)->where('rate_amount', 900)->firstOrFail();
        $this->assertFalse($old->is_active);
        $this->assertEquals('2026-06-01', $old->effective_end_date->format('Y-m-d'));
    }
}
