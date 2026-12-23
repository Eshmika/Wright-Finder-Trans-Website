<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Company extends Model
{
    public const REQUIRED_DOCUMENTS = [
        'usdot_registration',
        'business_registration',
        'w9_form',
    ];

    public const ALL_DOCUMENT_TYPES = [
        'usdot_registration' => 'USDOT Registration',
        'mc_authority' => 'MC Authority',
        'business_registration' => 'Business Registration',
        'w9_form' => 'W-9 Form',
    ];

    protected $fillable = [
        'company_uid',
        'legal_name',
        'dba_name',
        'email',
        'phone',
        'address',
        'owner_full_name',
        'usdot_number',
        'mc_number',
        'registration_status',
        'created_by',
    ];

    protected static function booted(): void
    {
        static::creating(function (Company $company) {
            if (empty($company->company_uid)) {
                $company->company_uid = self::generateUid();
            }
        });
    }

    public static function generateUid(): string
    {
        $lastId = (int) self::max('id') + 1;

        return 'WFT-CO-'.str_pad((string) $lastId, 5, '0', STR_PAD_LEFT);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CompanyDocument::class);
    }

    public function drivers(): HasMany
    {
        return $this->hasMany(Driver::class);
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(DriverVehicleAssignment::class);
    }

    public function uploadLinks(): HasMany
    {
        return $this->hasMany(DocumentUploadLink::class, 'target_id')
            ->where('target_type', 'company');
    }

    /**
     * Recompute registration_status based on current documents.
     */
    public function syncRegistrationStatus(): void
    {
        $docs = $this->documents()->get()->keyBy('document_type');

        $hasMissingRequired = false;
        $hasRejected = false;
        $allRequiredApproved = true;

        foreach (self::REQUIRED_DOCUMENTS as $type) {
            $doc = $docs->get($type);
            if (! $doc || $doc->status === 'Missing') {
                $hasMissingRequired = true;
                $allRequiredApproved = false;
            } elseif ($doc->status === 'Rejected') {
                $hasRejected = true;
                $allRequiredApproved = false;
            } elseif ($doc->status !== 'Approved') {
                $allRequiredApproved = false;
            }
        }

        if ($hasMissingRequired || $hasRejected) {
            $this->registration_status = 'Pending Documents';
        } elseif ($allRequiredApproved) {
            $this->registration_status = 'Approved';
        } else {
            $this->registration_status = 'Pending Review';
        }

        $this->save();
    }
}
