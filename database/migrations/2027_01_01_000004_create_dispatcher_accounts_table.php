<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Purely additive migration: creates dedicated `dispatcher_accounts` table
     * completely independent of Admin `users` and `driver_accounts`.
     */
    public function up(): void
    {
        if (! Schema::hasTable('dispatcher_accounts')) {
            Schema::create('dispatcher_accounts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('dispatcher_id')->unique()->constrained('dispatchers')->cascadeOnDelete();
                $table->string('username', 80)->unique();
                $table->string('email')->unique();
                $table->string('password');
                $table->boolean('must_change_password')->default(true);
                $table->boolean('is_suspended')->default(false);
                $table->timestamp('suspended_at')->nullable();
                $table->timestamp('invitation_sent_at')->nullable();
                $table->timestamp('last_login_at')->nullable();
                $table->string('last_login_ip', 45)->nullable();
                $table->rememberToken();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('auth_activity_logs') && ! Schema::hasColumn('auth_activity_logs', 'dispatcher_account_id')) {
            Schema::table('auth_activity_logs', function (Blueprint $table) {
                $table->foreignId('dispatcher_account_id')
                    ->nullable()
                    ->after('driver_account_id')
                    ->constrained('dispatcher_accounts')
                    ->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        // Additive migration — no destructive rollback to protect existing data.
    }
};
