<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Vehicle extends Model
{
    public const VEHICLE_TYPES = [
        'Semi Truck',
        'Box Truck',
        'Sprinter Van',
        'Cargo Van',
    ];

    public const OWNERSHIP_TYPES = [
        'Owned (Paid Off)',
        'Financed',
        'Leased',
        'Rented',
    ];

    public const STATUSES = [
        'Active',
        'Inactive',
        'Under Repair',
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
        'ownership_scope',
        'under_wft_authority',
        'wft_manages_payment',
        'status',
        'registration_status',
        'created_by',
    ];

    protected $casts = [
        'requires_cdl' => 'boolean',
        'required_endorsements' => 'array',
        'under_wft_authority' => 'boolean',
        'wft_manages_payment' => 'boolean',
    ];

    protected static function booted(): void
    {
        static::creating(function (Vehicle $vehicle) {
            if (empty($vehicle->vehicle_uid)) {
                $vehicle->vehicle_uid = self::generateUid();
            }
            if ($vehicle->vehicle_type === 'Semi Truck') {
                $vehicle->requires_cdl = true;
                $vehicle->required_license_class = $vehicle->required_license_class ?: 'Class A';
            }
            if (empty($vehicle->ownership_type)) {
                $vehicle->ownership_type = 'Owned (Paid Off)';
            }
            if (empty($vehicle->ownership_scope)) {
                $vehicle->ownership_scope = 'customer_owned';
            }
        });
    }

    public static function generateUid(): string
    {
        do {
            $uid = 'Reg-'.random_int(1000, 9999);
        } while (self::where('vehicle_uid', $uid)->exists());

        return $uid;
    }

    public function supportsTrailer(): bool
    {
        return in_array($this->vehicle_type, ['Semi Truck', 'Box Truck'], true);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function trailers(): HasMany
    {
        return $this->hasMany(Trailer::class)->latest();
    }

    public function financialRecords(): HasMany
    {
        return $this->hasMany(VehicleFinancialRecord::class)->latest();
    }

    public function activeFinancialRecord(): HasOne
    {
        return $this->hasOne(VehicleFinancialRecord::class)->where('is_active', true)->latestOfMany();
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(DriverVehicleAssignment::class)->latest('assigned_at');
    }

    public function activeDriver(): HasOne
    {
        return $this->hasOne(Driver::class, 'current_vehicle_id');
    }

    public function serviceAgreements(): HasMany
    {
        return $this->hasMany(CompanyServiceAgreement::class)->latest();
    }

    public function expensePreferences(): HasMany
    {
        return $this->hasMany(CompanyExpensePreference::class)->where('is_active', true);
    }

    public function dispatcherAssignments(): HasMany
    {
        return $this->hasMany(DispatcherAssignment::class)->latest('assigned_at');
    }
}
