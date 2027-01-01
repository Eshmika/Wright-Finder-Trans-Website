<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class W9Submission extends Model
{
    public const TAX_CLASSIFICATIONS = [
        'individual_sole_proprietor' => 'Individual/sole proprietor',
        'c_corporation' => 'C corporation',
        's_corporation' => 'S corporation',
        'partnership' => 'Partnership',
        'trust_estate' => 'Trust/estate',
        'llc' => 'Limited liability company (LLC)',
        'other' => 'Other',
    ];

    public const STATUSES = [
        'Draft',
        'Sent',
        'Submitted',
        'Approved',
        'Rejected',
    ];

    protected $fillable = [
        'company_id',
        'token',
        'recipient_email',
        'expires_at',
        'line1_name',
        'line2_business_name',
        'tax_classification',
        'llc_tax_code',
        'other_tax_description',
        'has_foreign_partners',
        'exempt_payee_code',
        'fatca_exemption_code',
        'address_line',
        'city_state_zip',
        'requester_name_address',
        'account_numbers',
        'tin_type',
        'ssn_digits',
        'ein_digits',
        'signature_type',
        'signature_data',
        'signature_typed_name',
        'signed_date',
        'signer_ip',
        'submitted_at',
        'status',
        'admin_notes',
        'created_by',
        'reviewed_by',
        'reviewed_at',
        'pdf_file_name',
        'google_drive_file_id',
        'google_drive_url',
    ];

    protected $casts = [
        'has_foreign_partners' => 'boolean',
        'expires_at' => 'datetime',
        'signed_date' => 'date:Y-m-d',
        'submitted_at' => 'datetime',
        'reviewed_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (W9Submission $w9) {
            if (empty($w9->token)) {
                $w9->token = Str::random(48);
            }
            if (empty($w9->expires_at)) {
                $w9->expires_at = now()->addDays(14);
            }
        });
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function ssnArray(): array
    {
        $digits = preg_replace('/\D+/', '', (string) $this->ssn_digits);

        return array_map(fn ($i) => $digits[$i] ?? '', range(0, 8));
    }

    public function einArray(): array
    {
        $digits = preg_replace('/\D+/', '', (string) $this->ein_digits);

        return array_map(fn ($i) => $digits[$i] ?? '', range(0, 8));
    }
}
