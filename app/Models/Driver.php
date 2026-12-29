<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Driver extends Model
{
    use SoftDeletes;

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

    public const PROFILE_STATUSES = [
        'Active',
        'Inactive',
        'Pending Review',
        'Pending Documents',
        'Suspended',
        'Archived',
    ];

    public const AVAILABILITY_STATUSES = [
        'Available',
        'On Load',
        'Off Duty',
        'On Leave',
        'Unavailable',
    ];

    protected $fillable = [
        'driver_uid',
        'user_id',
        'company_id',
        'current_vehicle_id',
        'is_business_owner',
        'owner_company_id',
        'is_owner_operator',
        'full_legal_name',
        'date_of_birth',
        'hire_date',
        'phone',
        'email',
        'address',
        'emergency_contact_name',
        'emergency_contact_relationship',
        'emergency_contact_phone',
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
        'availability_status',
        'archived_at',
        'created_by',
        'approved_by',
        'approved_at',
        'rejection_reason',
    ];

    protected $casts = [
        'date_of_birth' => 'date:Y-m-d',
        'hire_date' => 'date:Y-m-d',
        'license_expires_at' => 'date:Y-m-d',
        'medical_card_expires_at' => 'date:Y-m-d',
        'endorsements' => 'array',
        'is_business_owner' => 'boolean',
        'is_owner_operator' => 'boolean',
        'approved_at' => 'datetime',
        'archived_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Driver $driver) {
            if (empty($driver->driver_uid)) {
                $driver->driver_uid = self::generateUid();
            }
            if (empty($driver->hire_date)) {
                $driver->hire_date = now()->toDateString();
            }
            if (empty($driver->availability_status)) {
                $driver->availability_status = 'Available';
            }
        });
    }

    public static function generateUid(): string
    {
        do {
            $uid = 'Drv-'.random_int(1000, 9999);
        } while (self::withTrashed()->where('driver_uid', $uid)->exists());

        return $uid;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function portalAccount(): HasOne
    {
        return $this->hasOne(DriverAccount::class);
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(PortalNotification::class)->latest();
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

    public function availabilityLogs(): HasMany
    {
        return $this->hasMany(DriverAvailabilityLog::class)->latest();
    }

    public function loads(): HasMany
    {
        return $this->hasMany(Load::class)->latest('pickup_at');
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(DriverExpense::class)->latest('expense_date');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class)->latest('invoice_date');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(PortalMessage::class)->latest();
    }

    public function isAvailableForAssignment(): bool
    {
        if ($this->archived_at !== null || in_array($this->status, ['Inactive', 'Suspended', 'Archived'], true)) {
            return false;
        }

        return ! in_array($this->availability_status, ['Off Duty', 'On Leave', 'Unavailable'], true);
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
