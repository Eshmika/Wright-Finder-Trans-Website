<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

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
        'secondary_email',
        'owner_email',
        'phone',
        'owner_phone',
        'manager_phone',
        'fax_number',
        'address',
        'mailing_address',
        'owner_full_name',
        'owners',
        'usdot_number',
        'mc_number',
        'kyu_number',
        'ff_number',
        'ein_number',
        'scac_code',
        'ucr_number',
        'ifta_number',
        'additional_numbers',
        'bank_accounts',
        'factoring_info',
        'logo_file_name',
        'logo_google_drive_file_id',
        'logo_google_drive_url',
        'is_wft_company',
        'registration_type',
        'registration_status',
        'created_by',
        'approved_by',
        'approved_at',
        'rejection_reason',
    ];

    protected $casts = [
        'is_wft_company' => 'boolean',
        'approved_at' => 'datetime',
        'owners' => 'array',
        'additional_numbers' => 'array',
        'bank_accounts' => 'array',
        'factoring_info' => 'array',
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
        do {
            $uid = 'WFT-' . random_int(1000, 9999);
        } while (self::where('company_uid', $uid)->exists());

        return $uid;
    }

    /**
     * Find or automatically create the Wright Finder Trans LLC system carrier profile.
     * Used when registering under "Register with WFT" so WFT info is never re-entered.
     */
    public static function findOrCreateWftCompany(?int $userId = null): self
    {
        $existing = self::where('is_wft_company', true)->first();
        if ($existing) {
            return $existing;
        }

        return self::firstOrCreate(
            ['usdot_number' => 'WFT-CARRIER-001'],
            [
                'legal_name' => 'Wright Finder Trans LLC',
                'dba_name' => 'WFT',
                'email' => 'contact@wrightfindertrans.com',
                'phone' => '(404) 555-0100',
                'address' => 'Wright Finder Trans LLC Headquarters, Georgia, USA',
                'owner_full_name' => 'Wright Finder Trans LLC',
                'mc_number' => 'WFT-MC-001',
                'is_wft_company' => true,
                'registration_type' => 'wft',
                'registration_status' => 'Approved',
                'created_by' => $userId,
                'approved_by' => $userId,
                'approved_at' => now(),
            ]
        );
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CompanyDocument::class);
    }

    public function w9Submissions(): HasMany
    {
        return $this->hasMany(W9Submission::class)->latest();
    }

    public function latestW9Submission(): HasOne
    {
        return $this->hasOne(W9Submission::class)->latestOfMany();
    }

    public function drivers(): HasMany
    {
        return $this->hasMany(Driver::class);
    }

    public function ownerDriver(): HasOne
    {
        return $this->hasOne(Driver::class, 'owner_company_id');
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function trailers(): HasMany
    {
        return $this->hasMany(Trailer::class);
    }

    public function serviceAgreements(): HasMany
    {
        return $this->hasMany(CompanyServiceAgreement::class)->latest();
    }

    public function activeServiceAgreement(): HasOne
    {
        return $this->hasOne(CompanyServiceAgreement::class)->where('is_active', true)->latestOfMany();
    }

    public function expensePreferences(): HasMany
    {
        return $this->hasMany(CompanyExpensePreference::class)->where('is_active', true);
    }

    public function dispatcherAssignments(): HasMany
    {
        return $this->hasMany(DispatcherAssignment::class)->latest('assigned_at');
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
        if ($this->is_wft_company) {
            return;
        }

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
        } elseif ($allRequiredApproved && $this->approved_at) {
            $this->registration_status = 'Approved';
        } else {
            $this->registration_status = 'Pending Review';
        }

        $this->save();
    }
}
