<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DispatcherPaymentAgreement extends Model
{
    public const PAYMENT_METHODS = [
        'percentage_of_load' => 'Percentage of Load',
        'fixed_weekly' => 'Fixed Weekly Pay',
        'per_load' => 'Per-Load Pay',
        'hourly' => 'Hourly Pay',
        'monthly_salary' => 'Flat Monthly Salary',
    ];

    protected $fillable = [
        'dispatcher_id',
        'company_id',
        'vehicle_id',
        'payment_method',
        'rate_amount',
        'previous_rate',
        'change_type',
        'change_reason',
        'updated_by',
        'payment_frequency',
        'effective_date',
        'effective_end_date',
        'agreement_file_name',
        'agreement_google_drive_file_id',
        'agreement_google_drive_url',
        'is_active',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'rate_amount' => 'decimal:2',
        'previous_rate' => 'decimal:2',
        'effective_date' => 'date:Y-m-d',
        'effective_end_date' => 'date:Y-m-d',
        'is_active' => 'boolean',
    ];

    public function updatedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function dispatcher(): BelongsTo
    {
        return $this->belongsTo(Dispatcher::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
