<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Purely additive migration: adds Google Drive file attachment columns to `portal_messages`.
     */
    public function up(): void
    {
        Schema::table('portal_messages', function (Blueprint $table) {
            if (! Schema::hasColumn('portal_messages', 'attachment_file_name')) {
                $table->string('attachment_file_name')->nullable()->after('body');
            }
            if (! Schema::hasColumn('portal_messages', 'attachment_mime_type')) {
                $table->string('attachment_mime_type', 120)->nullable()->after('attachment_file_name');
            }
            if (! Schema::hasColumn('portal_messages', 'attachment_file_size')) {
                $table->unsignedBigInteger('attachment_file_size')->nullable()->after('attachment_mime_type');
            }
            if (! Schema::hasColumn('portal_messages', 'attachment_google_drive_file_id')) {
                $table->string('attachment_google_drive_file_id')->nullable()->after('attachment_file_size');
            }
            if (! Schema::hasColumn('portal_messages', 'attachment_google_drive_url')) {
                $table->text('attachment_google_drive_url')->nullable()->after('attachment_google_drive_file_id');
            }
        });
    }

    public function down(): void
    {
        // Additive migration — no destructive drop to protect existing data.
    }
};
