<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Driver extends Model
{
    public const ALL_DOCUMENT_TYPES = [
        'driver_license' => 'Driver License',
        'medical_certificate' => 'Medical Certificate',
        'driver_record' => 'Driver Record',
        'other' => 'Other',
    ];

    public const REQUIRED_DOCUMENTS = [
        'driver_license',
    ];

    public const ENDORSEMENTS = [
        'H' => 'Hazardous Materials',
        'N' => 'Tank Vehicles',
        'T' => 'Double or Triple Trailers',
        'P' => 'Passenger Vehicles',
        'S' => 'School Bus',
    ];

    protected $fillable = [
        'driver_uid',
        'company_id',
        'current_vehicle_id',
        'is_business_owner',
        'owner_company_id',
        'is_owner_operator',
        'full_legal_name',
        'date_of_birth',
        'phone',
        'email',
        'address',
        'license_number',
        'license_state',
        'license_category',
        'license_class',
        'endorsements',
        'restrictions',
        'license_expires_at',
        'medical_card_expires_at',
        'registration_status',
        'status',
        'created_by',
        'approved_by',
        'approved_at',
        'rejection_reason',
    ];

    protected $casts = [
        'date_of_birth' => 'date:Y-m-d',
        'license_expires_at' => 'date:Y-m-d',
        'medical_card_expires_at' => 'date:Y-m-d',
        'endorsements' => 'array',
        'is_business_owner' => 'boolean',
        'is_owner_operator' => 'boolean',
        'approved_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Driver $driver) {
            if (empty($driver->driver_uid)) {
                $lastId = (int) self::max('id') + 1;
                $driver->driver_uid = 'WFT-DR-'.str_pad((string) $lastId, 5, '0', STR_PAD_LEFT);
            }
        });
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function ownerCompany(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'owner_company_id');
    }

    public function currentVehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class, 'current_vehicle_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(DriverDocument::class);
    }

    public function paymentSetups(): HasMany
    {
        return $this->hasMany(DriverPaymentSetup::class)->latest();
    }

    public function activePaymentSetup(): HasOne
    {
        return $this->hasOne(DriverPaymentSetup::class)->where('is_active', true)->latestOfMany();
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(DriverVehicleAssignment::class)->latest('assigned_at');
    }

    public function syncRegistrationStatus(): void
    {
        $docs = $this->documents()->get()->keyBy('document_type');
        $required = self::REQUIRED_DOCUMENTS;
        if ($this->license_category === 'CDL') {
            $required[] = 'medical_certificate';
        }

        $hasMissing = false;
        $hasRejected = false;
        $allApproved = true;

        foreach ($required as $type) {
            $doc = $docs->get($type);
            if (! $doc || $doc->status === 'Missing') {
                $hasMissing = true;
                $allApproved = false;
            } elseif ($doc->status === 'Rejected') {
                $hasRejected = true;
                $allApproved = false;
            } elseif ($doc->status !== 'Approved') {
                $allApproved = false;
            }
        }

        if ($hasMissing || $hasRejected) {
            $this->registration_status = 'Pending Documents';
        } elseif ($allApproved && $this->approved_at) {
            $this->registration_status = 'Approved';
        } else {
            $this->registration_status = 'Pending Review';
        }

        $this->save();
    }
}
