<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Purely additive migration: creates `w9_submissions` table for digital IRS Form W-9 (Rev. March 2024)
     * fill, e-sign, email invitation, admin review/approval, A4 PDF export, and Google Drive linking.
     */
    public function up(): void
    {
        if (Schema::hasTable('w9_submissions')) {
            return;
        }

        Schema::create('w9_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('token', 64)->unique();
            $table->string('recipient_email')->nullable();
            $table->timestamp('expires_at')->nullable();

            // IRS Form W-9 (Rev. March 2024) Lines 1 - 7
            $table->string('line1_name')->nullable();
            $table->string('line2_business_name')->nullable();
            $table->string('tax_classification', 40)->nullable(); // individual_sole_proprietor, c_corporation, s_corporation, partnership, trust_estate, llc, other
            $table->string('llc_tax_code', 5)->nullable(); // C, S, P
            $table->string('other_tax_description')->nullable();
            $table->boolean('has_foreign_partners')->default(false); // Line 3b
            $table->string('exempt_payee_code', 30)->nullable(); // Line 4
            $table->string('fatca_exemption_code', 30)->nullable(); // Line 4
            $table->string('address_line')->nullable(); // Line 5
            $table->string('city_state_zip')->nullable(); // Line 6
            $table->text('requester_name_address')->nullable(); // Optional Requester's name & address
            $table->string('account_numbers')->nullable(); // Line 7

            // Part I: Taxpayer Identification Number (TIN)
            $table->string('tin_type', 10)->default('ein'); // ssn | ein
            $table->string('ssn_digits', 20)->nullable(); // 9 digits stored cleanly
            $table->string('ein_digits', 20)->nullable(); // 9 digits stored cleanly

            // Part II: Certification & Digital Signature
            $table->string('signature_type', 16)->default('draw'); // draw | type
            $table->longText('signature_data')->nullable(); // base64 PNG from HTML5 signature canvas
            $table->string('signature_typed_name')->nullable();
            $table->date('signed_date')->nullable();
            $table->string('signer_ip', 45)->nullable();
            $table->timestamp('submitted_at')->nullable();

            // Admin Review, Approval, A4 PDF Export & Google Drive Link
            $table->string('status', 30)->default('Sent')->index(); // Draft, Sent, Submitted, Approved, Rejected
            $table->text('admin_notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();

            $table->string('pdf_file_name')->nullable();
            $table->string('google_drive_file_id')->nullable();
            $table->text('google_drive_url')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        // Additive migration — no destructive drop to protect existing data.
    }
};
