<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PortalNotification extends Model
{
    protected $fillable = [
        'user_id',
        'title',
        'body',
        'type',
        'action_url',
        'read_at',
    ];

    protected $casts = [
        'read_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function notifyUser(?int $userId, string $title, string $body, string $type = 'info', ?string $actionUrl = null): ?self
    {
        if (! $userId) {
            return null;
        }

        return self::create([
            'user_id' => $userId,
            'title' => $title,
            'body' => $body,
            'type' => $type,
            'action_url' => $actionUrl,
        ]);
    }
}
