<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Purely additive migration: adds extended Wright Finder Trans LLC company profile fields
     * to `companies` without touching any existing columns or data.
     */
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            if (! Schema::hasColumn('companies', 'owners')) {
                $table->json('owners')->nullable()->after('owner_full_name');
            }
            if (! Schema::hasColumn('companies', 'mailing_address')) {
                $table->text('mailing_address')->nullable()->after('address');
            }
            if (! Schema::hasColumn('companies', 'owner_phone')) {
                $table->string('owner_phone', 40)->nullable()->after('phone');
            }
            if (! Schema::hasColumn('companies', 'manager_phone')) {
                $table->string('manager_phone', 40)->nullable()->after('owner_phone');
            }
            if (! Schema::hasColumn('companies', 'fax_number')) {
                $table->string('fax_number', 40)->nullable()->after('manager_phone');
            }
            if (! Schema::hasColumn('companies', 'secondary_email')) {
                $table->string('secondary_email')->nullable()->after('email');
            }
            if (! Schema::hasColumn('companies', 'owner_email')) {
                $table->string('owner_email')->nullable()->after('secondary_email');
            }
            if (! Schema::hasColumn('companies', 'kyu_number')) {
                $table->string('kyu_number', 50)->nullable()->after('mc_number');
            }
            if (! Schema::hasColumn('companies', 'ff_number')) {
                $table->string('ff_number', 50)->nullable()->after('kyu_number');
            }
            if (! Schema::hasColumn('companies', 'ein_number')) {
                $table->string('ein_number', 50)->nullable()->after('ff_number');
            }
            if (! Schema::hasColumn('companies', 'scac_code')) {
                $table->string('scac_code', 30)->nullable()->after('ein_number');
            }
            if (! Schema::hasColumn('companies', 'ucr_number')) {
                $table->string('ucr_number', 50)->nullable()->after('scac_code');
            }
            if (! Schema::hasColumn('companies', 'ifta_number')) {
                $table->string('ifta_number', 50)->nullable()->after('ucr_number');
            }
            if (! Schema::hasColumn('companies', 'additional_numbers')) {
                $table->json('additional_numbers')->nullable()->after('ifta_number');
            }
            if (! Schema::hasColumn('companies', 'bank_accounts')) {
                $table->json('bank_accounts')->nullable()->after('additional_numbers');
            }
            if (! Schema::hasColumn('companies', 'factoring_info')) {
                $table->json('factoring_info')->nullable()->after('bank_accounts');
            }
        });
    }

    public function down(): void
    {
        // Additive migration — no destructive rollback needed to protect existing data.
    }
};
