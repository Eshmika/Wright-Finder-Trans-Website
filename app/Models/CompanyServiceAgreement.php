<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompanyServiceAgreement extends Model
{
    public const PAYMENT_METHODS = [
        'Zelle',
        'Cash',
        'Check',
        'Credit Card',
        "Cashier's Check",
        'Online Payment',
    ];

    public const ADDITIONAL_SERVICES = [
        'load_insurance' => 'Load Insurance',
        'factoring_support' => 'Factoring Support',
        'other_services' => 'Other Services',
    ];

    public const BILLING_FREQUENCIES = [
        'Weekly',
        'Bi-Weekly',
        'Monthly',
        'Per Load',
    ];

    protected $fillable = [
        'company_id',
        'vehicle_id',
        'service_selection',
        'dispatching_enabled',
        'dispatching_pricing_type',
        'dispatching_rate_amount',
        'dispatching_billing_frequency',
        'dispatching_due_date_mode',
        'dispatching_invoice_due_date',
        'business_mgmt_enabled',
        'business_mgmt_pricing_type',
        'business_mgmt_rate_amount',
        'business_mgmt_billing_frequency',
        'business_mgmt_due_date_mode',
        'business_mgmt_invoice_due_date',
        'additional_services',
        'other_services_notes',
        'payment_methods',
        'billing_frequency',
        'billing_due_date_mode',
        'billing_invoice_due_date',
        'billing_contact',
        'agreement_file_name',
        'agreement_google_drive_file_id',
        'agreement_google_drive_url',
        'effective_date',
        'is_active',
        'created_by',
    ];

    protected $casts = [
        'dispatching_enabled' => 'boolean',
        'dispatching_rate_amount' => 'decimal:2',
        'dispatching_invoice_due_date' => 'date:Y-m-d',
        'business_mgmt_enabled' => 'boolean',
        'business_mgmt_rate_amount' => 'decimal:2',
        'business_mgmt_invoice_due_date' => 'date:Y-m-d',
        'additional_services' => 'array',
        'payment_methods' => 'array',
        'billing_invoice_due_date' => 'date:Y-m-d',
        'effective_date' => 'date:Y-m-d',
        'is_active' => 'boolean',
    ];

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
