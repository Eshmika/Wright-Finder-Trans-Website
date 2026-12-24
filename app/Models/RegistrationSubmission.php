<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RegistrationSubmission extends Model
{
    public const REGISTRATION_TYPES = [
        'trucking_business' => 'Register a Trucking Business',
        'driver' => 'Register as a Driver',
        'wft_own_vehicle' => 'Register with WFT (My Own Vehicle)',
        'wft_vehicle_driver' => 'WFT Vehicle + Driver',
        'wft_vehicle_only' => 'WFT Vehicle Only',
        'dispatcher' => 'Register as a Dispatcher',
    ];

    public const STATUSES = [
        'Pending Review',
        'Pending Documents',
        'Approved',
        'Rejected',
    ];

    protected $fillable = [
        'submission_uid',
        'registration_type',
        'applicant_name',
        'company_id',
        'driver_id',
        'vehicle_id',
        'dispatcher_id',
        'documents_status',
        'payment_status',
        'status',
        'summary_snapshot',
        'admin_notes',
        'submitted_by',
        'reviewed_by',
        'reviewed_at',
    ];

    protected $casts = [
        'summary_snapshot' => 'array',
        'reviewed_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (RegistrationSubmission $submission) {
            if (empty($submission->submission_uid)) {
                $lastId = (int) self::max('id') + 1;
                $submission->submission_uid = 'WFT-REG-'.str_pad((string) $lastId, 5, '0', STR_PAD_LEFT);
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

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function dispatcher(): BelongsTo
    {
        return $this->belongsTo(Dispatcher::class);
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
