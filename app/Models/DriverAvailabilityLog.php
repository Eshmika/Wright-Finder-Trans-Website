<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DriverAvailabilityLog extends Model
{
    public const STATUSES = [
        'Available',
        'On Load',
        'Off Duty',
        'On Leave',
        'Unavailable',
    ];

    protected $fillable = [
        'driver_id',
        'previous_status',
        'new_status',
        'effective_from',
        'effective_until',
        'reason',
        'changed_by',
    ];

    protected $casts = [
        'effective_from' => 'datetime',
        'effective_until' => 'datetime',
    ];

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function changer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
