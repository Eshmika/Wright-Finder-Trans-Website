<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Load extends Model
{
    public const STATUSES = [
        'Assigned',
        'In Transit',
        'Completed',
        'Cancelled',
        'Disputed',
        'Unpaid',
    ];

    public const PAYMENT_STATUSES = [
        'Unpaid',
        'Paid',
        'Disputed',
        'Cancelled',
    ];

    protected $fillable = [
        'load_uid',
        'company_id',
        'driver_id',
        'dispatcher_id',
        'vehicle_id',
        'trailer_id',
        'pickup_at',
        'pickup_location',
        'dropoff_at',
        'dropoff_location',
        'weight_lbs',
        'net_miles',
        'load_price',
        'dry_run_amount',
        'status',
        'payment_status',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'pickup_at' => 'datetime',
        'dropoff_at' => 'datetime',
        'net_miles' => 'decimal:2',
        'load_price' => 'decimal:2',
        'dry_run_amount' => 'decimal:2',
    ];

    protected static function booted(): void
    {
        static::creating(function (Load $load) {
            if (empty($load->load_uid)) {
                $lastId = (int) self::max('id') + 1001;
                $load->load_uid = 'LD-'.$lastId;
            }
        });
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function dispatcher(): BelongsTo
    {
        return $this->belongsTo(Dispatcher::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function trailer(): BelongsTo
    {
        return $this->belongsTo(Trailer::class);
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(DriverExpense::class);
    }
}
