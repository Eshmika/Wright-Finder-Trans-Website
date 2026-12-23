<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class DocumentUploadLink extends Model
{
    protected $fillable = [
        'token',
        'target_type',
        'target_id',
        'recipient_email',
        'requested_documents',
        'message',
        'expires_at',
        'completed_at',
        'created_by',
    ];

    protected $casts = [
        'requested_documents' => 'array',
        'expires_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (DocumentUploadLink $link) {
            if (empty($link->token)) {
                $link->token = Str::random(48);
            }
            if (empty($link->expires_at)) {
                $link->expires_at = now()->addDays(7);
            }
        });
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }
}
