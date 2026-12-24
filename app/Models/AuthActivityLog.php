<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuthActivityLog extends Model
{
    protected $fillable = [
        'user_id',
        'email_or_username',
        'event_type',
        'ip_address',
        'user_agent',
        'performed_by',
        'notes',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function performer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'performed_by');
    }

    public static function logEvent(
        ?int $userId,
        ?string $identifier,
        string $eventType,
        ?string $notes = null,
        ?int $performedBy = null,
    ): self {
        return self::create([
            'user_id' => $userId,
            'email_or_username' => $identifier,
            'event_type' => $eventType,
            'ip_address' => request()?->ip(),
            'user_agent' => request()?->userAgent(),
            'performed_by' => $performedBy ?? auth()->id(),
            'notes' => $notes,
        ]);
    }
}
