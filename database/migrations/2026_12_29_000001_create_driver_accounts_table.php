<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Dedicated driver_accounts table — completely separate from Admin `users` table!
        if (! Schema::hasTable('driver_accounts')) {
            Schema::create('driver_accounts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('driver_id')->unique()->constrained('drivers')->cascadeOnDelete();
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

        // 2. Auth activity logs: track dedicated driver_account_id alongside user_id
        Schema::table('auth_activity_logs', function (Blueprint $table) {
            if (! Schema::hasColumn('auth_activity_logs', 'driver_account_id')) {
                $table->foreignId('driver_account_id')->nullable()->after('user_id')->constrained('driver_accounts')->nullOnDelete();
            }
        });

        // 3. Portal notifications: allow notifying a driver directly by driver_id (independent of admin users)
        Schema::table('portal_notifications', function (Blueprint $table) {
            if (! Schema::hasColumn('portal_notifications', 'driver_id')) {
                $table->foreignId('driver_id')->nullable()->after('user_id')->constrained('drivers')->cascadeOnDelete();
            }
            $table->unsignedBigInteger('user_id')->nullable()->change();
        });

        // 4. Portal messages: allow driver-sent messages without requiring an admin users row
        Schema::table('portal_messages', function (Blueprint $table) {
            if (! Schema::hasColumn('portal_messages', 'sender_driver_id')) {
                $table->foreignId('sender_driver_id')->nullable()->after('sender_user_id')->constrained('drivers')->nullOnDelete();
            }
            $table->unsignedBigInteger('sender_user_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('driver_accounts');
    }
};
