<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Trailer extends Model
{
    public const OWNERSHIP_TYPES = [
        'Owned (Paid Off)',
        'Financed',
        'Leased',
        'Rented',
        'Provided by Another Company',
    ];

    public const STATUSES = [
        'Active',
        'Inactive',
        'Under Repair',
    ];

    protected $fillable = [
        'trailer_uid',
        'company_id',
        'vehicle_id',
        'ownership_scope',
        'trailer_reference_id',
        'year',
        'make',
        'model',
        'vin',
        'license_plate',
        'registration_state',
        'ownership_type',
        'is_external_provider',
        'provider_name',
        'provider_trailer_id',
        'pickup_date',
        'return_date',
        'provider_reference_number',
        'pickup_return_notes',
        'wft_manages_payment',
        'status',
    ];

    protected $casts = [
        'is_external_provider' => 'boolean',
        'wft_manages_payment' => 'boolean',
        'pickup_date' => 'date:Y-m-d',
        'return_date' => 'date:Y-m-d',
    ];

    protected static function booted(): void
    {
        static::creating(function (Trailer $trailer) {
            if (empty($trailer->trailer_uid)) {
                $lastId = (int) self::max('id') + 1;
                $trailer->trailer_uid = 'WFT-TR-'.str_pad((string) $lastId, 5, '0', STR_PAD_LEFT);
            }
            if ($trailer->ownership_type === 'Provided by Another Company') {
                $trailer->is_external_provider = true;
                $trailer->ownership_scope = 'external_provider';
                $trailer->wft_manages_payment = false;
            }
        });
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function financialRecords(): HasMany
    {
        return $this->hasMany(TrailerFinancialRecord::class)->latest();
    }

    public function activeFinancialRecord(): HasOne
    {
        return $this->hasOne(TrailerFinancialRecord::class)->where('is_active', true)->latestOfMany();
    }
}
