<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vehicle extends Model
{
    public const VEHICLE_TYPES = [
        'Semi Truck',
        'Box Truck',
        'Sprinter Van',
        'Cargo Van',
    ];

    protected $fillable = [
        'vehicle_uid',
        'company_id',
        'unit_number',
        'vehicle_type',
        'year',
        'make',
        'model',
        'vin',
        'license_plate',
        'registration_state',
        'requires_cdl',
        'required_license_class',
        'required_endorsements',
        'ownership_type',
        'status',
    ];

    protected $casts = [
        'requires_cdl' => 'boolean',
        'required_endorsements' => 'array',
    ];

    protected static function booted(): void
    {
        static::creating(function (Vehicle $vehicle) {
            if (empty($vehicle->vehicle_uid)) {
                $lastId = (int) self::max('id') + 1;
                $vehicle->vehicle_uid = 'WFT-VH-'.str_pad((string) $lastId, 5, '0', STR_PAD_LEFT);
            }
            if ($vehicle->vehicle_type === 'Semi Truck') {
                $vehicle->requires_cdl = true;
                $vehicle->required_license_class = $vehicle->required_license_class ?: 'Class A';
            }
        });
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(DriverVehicleAssignment::class);
    }
}
