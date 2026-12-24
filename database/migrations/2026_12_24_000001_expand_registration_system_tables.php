<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Users: role & admin-managed permissions (multiple Admins & Dispatchers)
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'role')) {
                $table->string('role', 30)->default('admin')->after('email');
            }
            if (! Schema::hasColumn('users', 'permissions')) {
                $table->json('permissions')->nullable()->after('role');
            }
        });

        // 2. Companies: WFT system company flag & approval audit fields
        Schema::table('companies', function (Blueprint $table) {
            if (! Schema::hasColumn('companies', 'is_wft_company')) {
                $table->boolean('is_wft_company')->default(false)->after('mc_number');
            }
            if (! Schema::hasColumn('companies', 'registration_type')) {
                $table->string('registration_type', 40)->default('trucking_business')->after('is_wft_company');
            }
            if (! Schema::hasColumn('companies', 'approved_by')) {
                $table->foreignId('approved_by')->nullable()->after('created_by')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('companies', 'approved_at')) {
                $table->timestamp('approved_at')->nullable()->after('approved_by');
            }
            if (! Schema::hasColumn('companies', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable()->after('approved_at');
            }
        });

        // 3. Vehicles: WFT-owned vs customer-owned, carrier authority, WFT payment management
        Schema::table('vehicles', function (Blueprint $table) {
            if (! Schema::hasColumn('vehicles', 'ownership_scope')) {
                $table->string('ownership_scope', 30)->default('customer_owned')->after('ownership_type');
            }
            if (! Schema::hasColumn('vehicles', 'under_wft_authority')) {
                $table->boolean('under_wft_authority')->default(false)->after('ownership_scope');
            }
            if (! Schema::hasColumn('vehicles', 'wft_manages_payment')) {
                $table->boolean('wft_manages_payment')->default(false)->after('under_wft_authority');
            }
            if (! Schema::hasColumn('vehicles', 'registration_status')) {
                $table->string('registration_status', 40)->default('Approved')->after('status');
            }
            if (! Schema::hasColumn('vehicles', 'created_by')) {
                $table->foreignId('created_by')->nullable()->after('registration_status')->constrained('users')->nullOnDelete();
            }
        });

        // 4. Drivers: Owner-driver linking & approval audit fields
        Schema::table('drivers', function (Blueprint $table) {
            if (! Schema::hasColumn('drivers', 'is_business_owner')) {
                $table->boolean('is_business_owner')->default(false)->after('current_vehicle_id');
            }
            if (! Schema::hasColumn('drivers', 'owner_company_id')) {
                $table->foreignId('owner_company_id')->nullable()->after('is_business_owner')->constrained('companies')->nullOnDelete();
            }
            if (! Schema::hasColumn('drivers', 'is_owner_operator')) {
                $table->boolean('is_owner_operator')->default(false)->after('owner_company_id');
            }
            if (! Schema::hasColumn('drivers', 'approved_by')) {
                $table->foreignId('approved_by')->nullable()->after('created_by')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('drivers', 'approved_at')) {
                $table->timestamp('approved_at')->nullable()->after('approved_by');
            }
            if (! Schema::hasColumn('drivers', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable()->after('approved_at');
            }
        });

        // 5. Driver payment setups: effective-dated history + optional vehicle link
        Schema::table('driver_payment_setups', function (Blueprint $table) {
            if (! Schema::hasColumn('driver_payment_setups', 'vehicle_id')) {
                $table->foreignId('vehicle_id')->nullable()->after('driver_id')->constrained('vehicles')->nullOnDelete();
            }
            if (! Schema::hasColumn('driver_payment_setups', 'effective_end_date')) {
                $table->date('effective_end_date')->nullable()->after('effective_date');
            }
            if (! Schema::hasColumn('driver_payment_setups', 'effective_on_first_load')) {
                $table->boolean('effective_on_first_load')->default(true)->after('effective_end_date');
            }
        });

        // 6. Vehicle financial records (separate history per truck)
        if (! Schema::hasTable('vehicle_financial_records')) {
            Schema::create('vehicle_financial_records', function (Blueprint $table) {
                $table->id();
                $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
                $table->string('ownership_type', 40); // Financed, Leased, Rented
                $table->string('lender_or_company');
                $table->decimal('payment_amount', 12, 2);
                $table->string('payment_frequency', 30)->default('Monthly');
                $table->date('start_date')->nullable();
                $table->date('end_date')->nullable();
                $table->date('payment_due_date')->nullable();
                $table->boolean('wft_managed')->default(false);
                $table->date('effective_from')->nullable();
                $table->date('effective_to')->nullable();
                $table->boolean('is_active')->default(true);
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        // 7. Trailers (separate records with unique WFT-TR-XXXXX ID and independent ownership)
        if (! Schema::hasTable('trailers')) {
            Schema::create('trailers', function (Blueprint $table) {
                $table->id();
                $table->string('trailer_uid', 32)->unique();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->string('ownership_scope', 30)->default('customer_owned'); // wft_owned, customer_owned, external_provider
                $table->string('trailer_reference_id', 80)->nullable(); // e.g. TR-001
                $table->unsignedSmallInteger('year')->nullable();
                $table->string('make', 80)->nullable();
                $table->string('model', 80)->nullable();
                $table->string('vin', 50)->nullable()->index();
                $table->string('license_plate', 40)->nullable();
                $table->string('registration_state', 20)->nullable();
                $table->string('ownership_type', 50)->default('Owned (Paid Off)'); // Owned (Paid Off), Financed, Leased, Rented, Provided by Another Company
                $table->boolean('is_external_provider')->default(false);
                $table->string('provider_name')->nullable(); // e.g. Amazon
                $table->string('provider_trailer_id', 100)->nullable(); // e.g. AMZ-7845
                $table->date('pickup_date')->nullable();
                $table->date('return_date')->nullable();
                $table->string('provider_reference_number', 100)->nullable();
                $table->text('pickup_return_notes')->nullable();
                $table->boolean('wft_manages_payment')->default(false);
                $table->string('status', 30)->default('Active'); // Active, Inactive, Under Repair
                $table->timestamps();
            });
        }

        // 8. Trailer financial records (separate history per trailer; NEVER used for externally provided trailers)
        if (! Schema::hasTable('trailer_financial_records')) {
            Schema::create('trailer_financial_records', function (Blueprint $table) {
                $table->id();
                $table->foreignId('trailer_id')->constrained('trailers')->cascadeOnDelete();
                $table->string('ownership_type', 40); // Financed, Leased, Rented
                $table->string('lender_or_company');
                $table->decimal('payment_amount', 12, 2);
                $table->string('payment_frequency', 30)->default('Monthly');
                $table->date('start_date')->nullable();
                $table->date('end_date')->nullable();
                $table->date('payment_due_date')->nullable();
                $table->boolean('wft_managed')->default(false);
                $table->date('effective_from')->nullable();
                $table->date('effective_to')->nullable();
                $table->boolean('is_active')->default(true);
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        // 9. Company Service Agreements (WFT Service Fees + Payment Methods + Additional Services — strictly separate!)
        if (! Schema::hasTable('company_service_agreements')) {
            Schema::create('company_service_agreements', function (Blueprint $table) {
                $table->id();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->string('service_selection', 40)->default('none'); // dispatching_only, business_management_only, both, none

                // Dispatching Service
                $table->boolean('dispatching_enabled')->default(false);
                $table->string('dispatching_pricing_type', 30)->nullable(); // percentage, flat_fee
                $table->decimal('dispatching_rate_amount', 10, 2)->nullable();
                $table->string('dispatching_billing_frequency', 30)->nullable();
                $table->string('dispatching_due_date_mode', 30)->nullable(); // set_now, first_load
                $table->date('dispatching_invoice_due_date')->nullable();

                // Business Management Service
                $table->boolean('business_mgmt_enabled')->default(false);
                $table->string('business_mgmt_pricing_type', 30)->nullable(); // flat_fee, agreed_pricing
                $table->decimal('business_mgmt_rate_amount', 10, 2)->nullable();
                $table->string('business_mgmt_billing_frequency', 30)->nullable();
                $table->string('business_mgmt_due_date_mode', 30)->nullable(); // set_now, first_load
                $table->date('business_mgmt_invoice_due_date')->nullable();

                // Additional Services
                $table->json('additional_services')->nullable(); // ["load_insurance", "factoring_support", "other"]
                $table->text('other_services_notes')->nullable();

                // Payment Methods & Billing
                $table->json('payment_methods')->nullable(); // ["Zelle", "Cash", "Check", "Credit Card", "Cashier's Check", "Online Payment"]
                $table->string('billing_frequency', 30)->nullable();
                $table->string('billing_due_date_mode', 30)->nullable(); // set_now, first_load
                $table->date('billing_invoice_due_date')->nullable();
                $table->string('billing_contact')->nullable();

                // Signed Agreement (stored on Google Drive)
                $table->string('agreement_file_name')->nullable();
                $table->string('agreement_google_drive_file_id')->nullable();
                $table->text('agreement_google_drive_url')->nullable();

                $table->date('effective_date')->nullable();
                $table->boolean('is_active')->default(true);
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        // 10. Company Expense Preferences (each managed expense has its own frequency & payment due date)
        if (! Schema::hasTable('company_expense_preferences')) {
            Schema::create('company_expense_preferences', function (Blueprint $table) {
                $table->id();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->string('expense_type', 50); // fuel_gas, repairs, maintenance, towing, tires, tolls, insurance, driver_cash_advance
                $table->boolean('wft_managed')->default(true);
                $table->string('payment_frequency', 30)->nullable();
                $table->string('due_date_mode', 30)->default('first_load'); // set_now, first_load
                $table->date('payment_due_date')->nullable();
                $table->boolean('is_active')->default(true);
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        // 11. Dispatchers (unique profile with WFT-DP-XXXXX ID)
        if (! Schema::hasTable('dispatchers')) {
            Schema::create('dispatchers', function (Blueprint $table) {
                $table->id();
                $table->string('dispatcher_uid', 32)->unique();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->string('full_legal_name');
                $table->string('phone', 40);
                $table->string('email')->unique();
                $table->text('address')->nullable();
                $table->string('assignment_scope', 40)->default('specific_vehicles');
                $table->string('management_level', 40)->default('standard_dispatcher');
                $table->json('permissions')->nullable();
                $table->string('registration_status', 40)->default('Pending Review');
                $table->string('status', 30)->default('Active');
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('approved_at')->nullable();
                $table->text('rejection_reason')->nullable();
                $table->timestamps();
            });
        }

        // 12. Dispatcher Payment Agreements (strictly separate from driver payments; effective-dated history)
        if (! Schema::hasTable('dispatcher_payment_agreements')) {
            Schema::create('dispatcher_payment_agreements', function (Blueprint $table) {
                $table->id();
                $table->foreignId('dispatcher_id')->constrained('dispatchers')->cascadeOnDelete();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->string('payment_method', 40); // percentage_of_load, fixed_weekly, per_load, hourly, monthly_salary
                $table->decimal('rate_amount', 10, 2);
                $table->string('payment_frequency', 30)->default('Weekly');
                $table->date('effective_date')->nullable();
                $table->date('effective_end_date')->nullable();
                $table->string('agreement_file_name')->nullable();
                $table->string('agreement_google_drive_file_id')->nullable();
                $table->text('agreement_google_drive_url')->nullable();
                $table->boolean('is_active')->default(true);
                $table->text('notes')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        // 13. Dispatcher Assignments (historical — never deleted when reassigned)
        if (! Schema::hasTable('dispatcher_assignments')) {
            Schema::create('dispatcher_assignments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('dispatcher_id')->constrained('dispatchers')->cascadeOnDelete();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
                $table->string('assignment_scope', 40)->default('specific_vehicles');
                $table->timestamp('assigned_at');
                $table->timestamp('unassigned_at')->nullable();
                $table->text('reason')->nullable();
                $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        // 14. Registration Submissions (unified Admin Review & Approval Queue)
        if (! Schema::hasTable('registration_submissions')) {
            Schema::create('registration_submissions', function (Blueprint $table) {
                $table->id();
                $table->string('submission_uid', 32)->unique();
                $table->string('registration_type', 50); // trucking_business, driver, wft_own_vehicle, wft_vehicle_driver, wft_vehicle_only, dispatcher
                $table->string('applicant_name');
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->foreignId('dispatcher_id')->nullable()->constrained('dispatchers')->nullOnDelete();
                $table->string('documents_status', 40)->default('Documents Pending');
                $table->string('payment_status', 40)->default('Skipped');
                $table->string('status', 40)->default('Pending Review'); // Pending Review, Pending Documents, Approved, Rejected
                $table->json('summary_snapshot')->nullable();
                $table->text('admin_notes')->nullable();
                $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();
            });
        }

        // 15. Registration Drafts (Save for Later & Resume across all registration workflows)
        if (! Schema::hasTable('registration_drafts')) {
            Schema::create('registration_drafts', function (Blueprint $table) {
                $table->id();
                $table->string('draft_uid', 32)->unique();
                $table->string('registration_type', 50); // trucking_business, driver, wft, dispatcher
                $table->string('title')->nullable();
                $table->unsignedTinyInteger('current_step')->default(1);
                $table->longText('payload');
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        // Additive-safe down (only drops tables introduced by this migration if ever explicitly reversed)
        Schema::dropIfExists('registration_drafts');
        Schema::dropIfExists('registration_submissions');
        Schema::dropIfExists('dispatcher_assignments');
        Schema::dropIfExists('dispatcher_payment_agreements');
        Schema::dropIfExists('dispatchers');
        Schema::dropIfExists('company_expense_preferences');
        Schema::dropIfExists('company_service_agreements');
        Schema::dropIfExists('trailer_financial_records');
        Schema::dropIfExists('trailers');
        Schema::dropIfExists('vehicle_financial_records');
    }
};
