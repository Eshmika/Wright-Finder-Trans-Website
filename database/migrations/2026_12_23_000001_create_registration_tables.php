<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('company_uid', 32)->unique();
            $table->string('legal_name');
            $table->string('dba_name')->nullable();
            $table->string('email');
            $table->string('phone', 40);
            $table->text('address');
            $table->string('owner_full_name');
            $table->string('usdot_number', 50)->unique();
            $table->string('mc_number', 50)->nullable()->index();
            $table->string('registration_status', 40)->default('Pending Documents');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('company_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('document_type', 60); // usdot_registration, mc_authority, business_registration, w9_form
            $table->string('file_name')->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->string('mime_type', 120)->nullable();
            $table->string('google_drive_file_id')->nullable();
            $table->text('google_drive_url')->nullable();
            $table->string('local_path')->nullable();
            $table->timestamp('uploaded_at')->nullable();
            $table->date('expires_at')->nullable();
            $table->string('status', 40)->default('Missing'); // Uploaded, Pending Review, Approved, Rejected, Missing
            $table->text('admin_notes')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->unique(['company_id', 'document_type']);
        });

        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('vehicle_uid', 32)->unique();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->string('unit_number', 50)->nullable();
            $table->string('vehicle_type', 50); // Semi Truck, Box Truck, Sprinter Van, Cargo Van
            $table->unsignedSmallInteger('year');
            $table->string('make', 80);
            $table->string('model', 80);
            $table->string('vin', 50)->unique();
            $table->string('license_plate', 40);
            $table->string('registration_state', 20);
            $table->boolean('requires_cdl')->default(false);
            $table->string('required_license_class', 30)->nullable(); // Class A, Class B, etc.
            $table->json('required_endorsements')->nullable();
            $table->string('ownership_type', 40)->nullable(); // Owned, Financed, Leased, Rented
            $table->string('status', 30)->default('Active'); // Active, Inactive, Under Repair
            $table->timestamps();
        });

        Schema::create('drivers', function (Blueprint $table) {
            $table->id();
            $table->string('driver_uid', 32)->unique();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->foreignId('current_vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
            $table->string('full_legal_name');
            $table->date('date_of_birth');
            $table->string('phone', 40);
            $table->string('email')->unique();
            $table->text('address');
            $table->string('license_number', 80);
            $table->string('license_state', 20);
            $table->string('license_category', 30); // CDL, Driver License
            $table->string('license_class', 30)->nullable(); // Class A, Class B, Class C, Regular
            $table->json('endorsements')->nullable(); // ["H", "N", "T", "P", "S"]
            $table->string('restrictions')->nullable();
            $table->date('license_expires_at');
            $table->date('medical_card_expires_at')->nullable();
            $table->string('registration_status', 40)->default('Pending Documents');
            $table->string('status', 30)->default('Active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('driver_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->string('document_type', 60); // driver_license, medical_certificate, driver_record, other
            $table->string('file_name')->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->string('mime_type', 120)->nullable();
            $table->string('google_drive_file_id')->nullable();
            $table->text('google_drive_url')->nullable();
            $table->string('local_path')->nullable();
            $table->timestamp('uploaded_at')->nullable();
            $table->date('expires_at')->nullable();
            $table->string('status', 40)->default('Missing'); // Uploaded, Pending Review, Approved, Rejected, Missing
            $table->text('admin_notes')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->unique(['driver_id', 'document_type']);
        });

        Schema::create('driver_payment_setups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->string('vehicle_type', 50)->nullable(); // Semi Truck, Box Truck, Sprinter Van, Cargo Van, or null (Default)
            $table->string('payment_method', 40); // percentage_of_load, fixed_weekly, per_load, hourly
            $table->decimal('rate_amount', 10, 2);
            $table->string('payment_frequency', 30)->default('Weekly'); // Weekly, Bi-Weekly, Monthly, Per Load
            $table->date('effective_date')->nullable();
            $table->string('agreement_file_name')->nullable();
            $table->string('agreement_google_drive_file_id')->nullable();
            $table->text('agreement_google_drive_url')->nullable();
            $table->string('agreement_local_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('driver_vehicle_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->string('assignment_type', 20)->default('permanent'); // permanent, temporary
            $table->timestamp('assigned_at');
            $table->timestamp('unassigned_at')->nullable();
            $table->text('reason')->nullable();
            $table->boolean('payment_updated')->default(false);
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('document_upload_links', function (Blueprint $table) {
            $table->id();
            $table->string('token', 64)->unique();
            $table->string('target_type', 20); // company, driver
            $table->unsignedBigInteger('target_id');
            $table->string('recipient_email');
            $table->json('requested_documents')->nullable();
            $table->text('message')->nullable();
            $table->timestamp('expires_at');
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['target_type', 'target_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_upload_links');
        Schema::dropIfExists('driver_vehicle_assignments');
        Schema::dropIfExists('driver_payment_setups');
        Schema::dropIfExists('driver_documents');
        Schema::dropIfExists('drivers');
        Schema::dropIfExists('vehicles');
        Schema::dropIfExists('company_documents');
        Schema::dropIfExists('companies');
    }
};
