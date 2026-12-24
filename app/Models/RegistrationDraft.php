<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RegistrationDraft extends Model
{
    protected $fillable = [
        'draft_uid',
        'registration_type',
        'title',
        'current_step',
        'payload',
        'user_id',
    ];

    protected $casts = [
        'payload' => 'array',
        'current_step' => 'integer',
    ];

    protected static function booted(): void
    {
        static::creating(function (RegistrationDraft $draft) {
            if (empty($draft->draft_uid)) {
                $lastId = (int) self::max('id') + 1;
                $draft->draft_uid = 'DRAFT-'.str_pad((string) $lastId, 5, '0', STR_PAD_LEFT);
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
