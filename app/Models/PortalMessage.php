<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PortalMessage extends Model
{
    protected $fillable = [
        'driver_id',
        'sender_user_id',
        'sender_driver_id',
        'sender_role',
        'subject',
        'body',
        'attachment_file_name',
        'attachment_mime_type',
        'attachment_file_size',
        'attachment_google_drive_file_id',
        'attachment_google_drive_url',
        'read_at',
    ];

    protected $casts = [
        'read_at' => 'datetime',
    ];

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_user_id');
    }

    public function senderDriver(): BelongsTo
    {
        return $this->belongsTo(Driver::class, 'sender_driver_id');
    }
}
