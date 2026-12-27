<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Users: username, forced temp-password change, suspension & login activity metadata
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'username')) {
                $table->string('username', 80)->nullable()->unique()->after('name');
            }
            if (! Schema::hasColumn('users', 'must_change_password')) {
                $table->boolean('must_change_password')->default(false)->after('permissions');
            }
            if (! Schema::hasColumn('users', 'is_suspended')) {
                $table->boolean('is_suspended')->default(false)->after('must_change_password');
            }
            if (! Schema::hasColumn('users', 'suspended_at')) {
                $table->timestamp('suspended_at')->nullable()->after('is_suspended');
            }
            if (! Schema::hasColumn('users', 'last_login_at')) {
                $table->timestamp('last_login_at')->nullable()->after('suspended_at');
            }
            if (! Schema::hasColumn('users', 'last_login_ip')) {
                $table->string('last_login_ip', 45)->nullable()->after('last_login_at');
            }
        });

        // 2. Companies: external carrier logo on Google Drive (for Dynamic Invoice Arrangement #3)
        Schema::table('companies', function (Blueprint $table) {
            if (! Schema::hasColumn('companies', 'logo_file_name')) {
                $table->string('logo_file_name')->nullable()->after('mc_number');
            }
            if (! Schema::hasColumn('companies', 'logo_google_drive_file_id')) {
                $table->string('logo_google_drive_file_id')->nullable()->after('logo_file_name');
            }
            if (! Schema::hasColumn('companies', 'logo_google_drive_url')) {
                $table->text('logo_google_drive_url')->nullable()->after('logo_google_drive_file_id');
            }
        });

        // 3. Drivers: portal user link, hire date, emergency contact, availability, archive & soft delete
        Schema::table('drivers', function (Blueprint $table) {
            if (! Schema::hasColumn('drivers', 'user_id')) {
                $table->foreignId('user_id')->nullable()->after('driver_uid')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('drivers', 'hire_date')) {
                $table->date('hire_date')->nullable()->after('date_of_birth');
            }
            if (! Schema::hasColumn('drivers', 'emergency_contact_name')) {
                $table->string('emergency_contact_name')->nullable()->after('address');
            }
            if (! Schema::hasColumn('drivers', 'emergency_contact_relationship')) {
                $table->string('emergency_contact_relationship', 80)->nullable()->after('emergency_contact_name');
            }
            if (! Schema::hasColumn('drivers', 'emergency_contact_phone')) {
                $table->string('emergency_contact_phone', 40)->nullable()->after('emergency_contact_relationship');
            }
            if (! Schema::hasColumn('drivers', 'availability_status')) {
                $table->string('availability_status', 30)->default('Available')->after('status');
            }
            if (! Schema::hasColumn('drivers', 'archived_at')) {
                $table->timestamp('archived_at')->nullable()->after('availability_status');
            }
            if (! Schema::hasColumn('drivers', 'deleted_at')) {
                $table->softDeletes();
            }
        });

        // 4. Dispatchers: parity fields with Driver profile (emergency contact, hire date, archive & soft delete)
        Schema::table('dispatchers', function (Blueprint $table) {
            if (! Schema::hasColumn('dispatchers', 'hire_date')) {
                $table->date('hire_date')->nullable()->after('address');
            }
            if (! Schema::hasColumn('dispatchers', 'emergency_contact_name')) {
                $table->string('emergency_contact_name')->nullable()->after('hire_date');
            }
            if (! Schema::hasColumn('dispatchers', 'emergency_contact_relationship')) {
                $table->string('emergency_contact_relationship', 80)->nullable()->after('emergency_contact_name');
            }
            if (! Schema::hasColumn('dispatchers', 'emergency_contact_phone')) {
                $table->string('emergency_contact_phone', 40)->nullable()->after('emergency_contact_relationship');
            }
            if (! Schema::hasColumn('dispatchers', 'archived_at')) {
                $table->timestamp('archived_at')->nullable()->after('status');
            }
            if (! Schema::hasColumn('dispatchers', 'deleted_at')) {
                $table->softDeletes();
            }
        });

        // 5. Driver Payment Setups: Payment Rate History fields (previous rate, change type, reason, updated by)
        Schema::table('driver_payment_setups', function (Blueprint $table) {
            if (! Schema::hasColumn('driver_payment_setups', 'previous_rate')) {
                $table->decimal('previous_rate', 10, 2)->nullable()->after('rate_amount');
            }
            if (! Schema::hasColumn('driver_payment_setups', 'change_type')) {
                $table->string('change_type', 30)->nullable()->after('previous_rate');
            }
            if (! Schema::hasColumn('driver_payment_setups', 'change_reason')) {
                $table->text('change_reason')->nullable()->after('change_type');
            }
            if (! Schema::hasColumn('driver_payment_setups', 'updated_by')) {
                $table->foreignId('updated_by')->nullable()->after('change_reason')->constrained('users')->nullOnDelete();
            }
        });

        // 6. Dispatcher Payment Agreements: matching Payment Rate History fields
        Schema::table('dispatcher_payment_agreements', function (Blueprint $table) {
            if (! Schema::hasColumn('dispatcher_payment_agreements', 'previous_rate')) {
                $table->decimal('previous_rate', 10, 2)->nullable()->after('rate_amount');
            }
            if (! Schema::hasColumn('dispatcher_payment_agreements', 'change_type')) {
                $table->string('change_type', 30)->nullable()->after('previous_rate');
            }
            if (! Schema::hasColumn('dispatcher_payment_agreements', 'change_reason')) {
                $table->text('change_reason')->nullable()->after('change_type');
            }
            if (! Schema::hasColumn('dispatcher_payment_agreements', 'updated_by')) {
                $table->foreignId('updated_by')->nullable()->after('change_reason')->constrained('users')->nullOnDelete();
            }
        });

        // 7. Driver Availability Logs
        if (! Schema::hasTable('driver_availability_logs')) {
            Schema::create('driver_availability_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
                $table->string('previous_status', 30)->nullable();
                $table->string('new_status', 30);
                $table->timestamp('effective_from')->nullable();
                $table->timestamp('effective_until')->nullable();
                $table->text('reason')->nullable();
                $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        // 8. Audit History Logs (Drivers, Dispatchers, Invoices, etc.)
        if (! Schema::hasTable('audit_logs')) {
            Schema::create('audit_logs', function (Blueprint $table) {
                $table->id();
                $table->string('auditable_type', 80);
                $table->unsignedBigInteger('auditable_id');
                $table->string('action', 120);
                $table->text('details')->nullable();
                $table->json('old_values')->nullable();
                $table->json('new_values')->nullable();
                $table->foreignId('performed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->string('ip_address', 45)->nullable();
                $table->timestamps();

                $table->index(['auditable_type', 'auditable_id']);
            });
        }

        // 9. Auth Activity Logs (login activity, password resets, temp passwords, suspension)
        if (! Schema::hasTable('auth_activity_logs')) {
            Schema::create('auth_activity_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('email_or_username')->nullable();
                $table->string('event_type', 60);
                $table->string('ip_address', 45)->nullable();
                $table->text('user_agent')->nullable();
                $table->foreignId('performed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        // 10. Loads / Trips (overlap protection, linked to driver, vehicle & trailer, status tracking)
        if (! Schema::hasTable('loads')) {
            Schema::create('loads', function (Blueprint $table) {
                $table->id();
                $table->string('load_uid', 32)->unique();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
                $table->foreignId('dispatcher_id')->nullable()->constrained('dispatchers')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->foreignId('trailer_id')->nullable()->constrained('trailers')->nullOnDelete();
                $table->timestamp('pickup_at')->nullable();
                $table->string('pickup_location');
                $table->timestamp('dropoff_at')->nullable();
                $table->string('dropoff_location');
                $table->unsignedInteger('weight_lbs')->nullable();
                $table->decimal('net_miles', 10, 2)->nullable();
                $table->decimal('load_price', 12, 2)->default(0); // Gross income for this load
                $table->decimal('dry_run_amount', 12, 2)->default(0);
                $table->string('status', 30)->default('Assigned'); // Assigned, In Transit, Completed, Cancelled, Disputed, Unpaid
                $table->string('payment_status', 30)->default('Unpaid'); // Unpaid, Paid, Disputed, Cancelled
                $table->text('notes')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        // 11. Driver Expenses, Reimbursements/Credits & Deductions (with Google Drive receipt image & GPS tracking)
        if (! Schema::hasTable('driver_expenses')) {
            Schema::create('driver_expenses', function (Blueprint $table) {
                $table->id();
                $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->foreignId('load_id')->nullable()->constrained('loads')->nullOnDelete();
                $table->string('entry_type', 30)->default('expense'); // expense, credit, deduction, advance
                $table->string('category', 60); // gas_fuel, credit, load_payment, detention, repairs, maintenance, tolls, tires, towing, cash_advance, other
                $table->date('expense_date');
                $table->decimal('amount', 12, 2);
                $table->string('who_paid', 30)->default('Driver'); // Driver, Company, WFT
                $table->string('pickup_destination')->nullable();
                $table->string('dropoff_destination')->nullable();
                $table->string('location_label')->nullable();
                $table->decimal('gps_latitude', 10, 7)->nullable();
                $table->decimal('gps_longitude', 10, 7)->nullable();
                $table->string('receipt_file_name')->nullable();
                $table->string('receipt_google_drive_file_id')->nullable();
                $table->text('receipt_google_drive_url')->nullable();
                $table->string('status', 30)->default('Approved'); // Pending, Approved, Rejected
                $table->text('notes')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        // 12. Dynamic Invoices (ONE system supporting all 3 operating arrangements; immutable historical snapshots)
        if (! Schema::hasTable('invoices')) {
            Schema::create('invoices', function (Blueprint $table) {
                $table->id();
                $table->string('invoice_number', 40)->unique();
                $table->string('share_token', 64)->unique();
                $table->string('operating_arrangement', 50); // wft_owned_company_driver, owner_operator_wft_authority, external_carrier_own_authority
                $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
                $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
                $table->foreignId('dispatcher_id')->nullable()->constrained('dispatchers')->nullOnDelete();
                $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
                $table->foreignId('trailer_id')->nullable()->constrained('trailers')->nullOnDelete();

                // Pay Period (Monday 00:01 AM to Sunday 00:00 Midnight) + Invoice & Due Dates
                $table->date('period_start_date');
                $table->date('period_end_date');
                $table->string('period_start_time', 25)->default('00:01 AM');
                $table->string('period_end_time', 25)->default('00:00 (Midnight)');
                $table->date('invoice_date');
                $table->date('payment_due_date');
                $table->date('pay_date')->nullable();

                $table->unsignedInteger('starting_odometer')->nullable();
                $table->unsignedInteger('ending_odometer')->nullable();

                // Historical immutable snapshots
                $table->json('carrier_snapshot');
                $table->string('vehicle_owner_label', 120);
                $table->string('driver_payment_method', 40)->default('percentage_of_load');
                $table->decimal('driver_rate', 10, 2)->default(0);
                $table->string('dispatcher_payment_method', 40)->nullable();
                $table->decimal('dispatcher_rate', 10, 2)->default(0);
                $table->string('wft_dispatching_pricing_type', 30)->default('percentage');
                $table->decimal('wft_dispatching_rate', 10, 2)->default(0);
                $table->decimal('company_carrier_percent', 10, 2)->default(0);

                // Strictly separated Gross-Income-first financial totals
                $table->decimal('gross_income', 12, 2)->default(0);
                $table->decimal('driver_earnings', 12, 2)->default(0);
                $table->decimal('dispatcher_earnings', 12, 2)->default(0);
                $table->decimal('wft_earnings', 12, 2)->default(0);
                $table->decimal('company_earnings', 12, 2)->default(0);
                $table->decimal('total_fuel_expenses', 12, 2)->default(0);
                $table->decimal('total_other_expenses', 12, 2)->default(0);
                $table->decimal('total_credits', 12, 2)->default(0);
                $table->decimal('total_deductions', 12, 2)->default(0);
                $table->decimal('cash_advances', 12, 2)->default(0);
                $table->decimal('final_driver_settlement', 12, 2)->default(0);

                $table->json('loads_snapshot')->nullable();
                $table->json('credits_snapshot')->nullable();
                $table->json('expenses_snapshot')->nullable();
                $table->json('deductions_snapshot')->nullable();

                $table->string('payment_status', 30)->default('Unpaid'); // Unpaid, Paid, Disputed, Cancelled
                $table->string('payment_method', 50)->nullable();
                $table->string('payment_reference', 100)->nullable();
                $table->boolean('is_finalized')->default(true);
                $table->text('notes')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        // 13. Driver Portal Notifications
        if (! Schema::hasTable('portal_notifications')) {
            Schema::create('portal_notifications', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->string('title');
                $table->text('body');
                $table->string('type', 40)->default('info');
                $table->string('action_url')->nullable();
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
            });
        }

        // 14. Driver ↔ Admin/Dispatcher Inbox Messages
        if (! Schema::hasTable('portal_messages')) {
            Schema::create('portal_messages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
                $table->foreignId('sender_user_id')->constrained('users')->cascadeOnDelete();
                $table->string('sender_role', 30)->default('driver'); // driver, admin, dispatcher
                $table->string('subject')->nullable();
                $table->text('body');
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('portal_messages');
        Schema::dropIfExists('portal_notifications');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('driver_expenses');
        Schema::dropIfExists('loads');
        Schema::dropIfExists('auth_activity_logs');
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('driver_availability_logs');
    }
};
