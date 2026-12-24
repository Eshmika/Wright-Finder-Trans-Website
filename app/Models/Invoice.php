<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Invoice extends Model
{
    public const ARRANGEMENTS = [
        'wft_owned_company_driver' => 'WFT-Owned Vehicle & Company Driver',
        'owner_operator_wft_authority' => 'Owner-Operator Under WFT Authority',
        'external_carrier_own_authority' => 'External Trucking Company (Own Authority)',
    ];

    public const PAYMENT_STATUSES = [
        'Unpaid',
        'Paid',
        'Disputed',
        'Cancelled',
    ];

    protected $fillable = [
        'invoice_number',
        'share_token',
        'operating_arrangement',
        'company_id',
        'driver_id',
        'dispatcher_id',
        'vehicle_id',
        'trailer_id',
        'period_start_date',
        'period_end_date',
        'period_start_time',
        'period_end_time',
        'invoice_date',
        'payment_due_date',
        'pay_date',
        'starting_odometer',
        'ending_odometer',
        'carrier_snapshot',
        'vehicle_owner_label',
        'driver_payment_method',
        'driver_rate',
        'dispatcher_payment_method',
        'dispatcher_rate',
        'wft_dispatching_pricing_type',
        'wft_dispatching_rate',
        'company_carrier_percent',
        'gross_income',
        'driver_earnings',
        'dispatcher_earnings',
        'wft_earnings',
        'company_earnings',
        'total_fuel_expenses',
        'total_other_expenses',
        'total_credits',
        'total_deductions',
        'cash_advances',
        'final_driver_settlement',
        'loads_snapshot',
        'credits_snapshot',
        'expenses_snapshot',
        'deductions_snapshot',
        'payment_status',
        'payment_method',
        'payment_reference',
        'is_finalized',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'period_start_date' => 'date:Y-m-d',
        'period_end_date' => 'date:Y-m-d',
        'invoice_date' => 'date:Y-m-d',
        'payment_due_date' => 'date:Y-m-d',
        'pay_date' => 'date:Y-m-d',
        'carrier_snapshot' => 'array',
        'loads_snapshot' => 'array',
        'credits_snapshot' => 'array',
        'expenses_snapshot' => 'array',
        'deductions_snapshot' => 'array',
        'driver_rate' => 'decimal:2',
        'dispatcher_rate' => 'decimal:2',
        'wft_dispatching_rate' => 'decimal:2',
        'company_carrier_percent' => 'decimal:2',
        'gross_income' => 'decimal:2',
        'driver_earnings' => 'decimal:2',
        'dispatcher_earnings' => 'decimal:2',
        'wft_earnings' => 'decimal:2',
        'company_earnings' => 'decimal:2',
        'total_fuel_expenses' => 'decimal:2',
        'total_other_expenses' => 'decimal:2',
        'total_credits' => 'decimal:2',
        'total_deductions' => 'decimal:2',
        'cash_advances' => 'decimal:2',
        'final_driver_settlement' => 'decimal:2',
        'is_finalized' => 'boolean',
    ];

    protected static function booted(): void
    {
        static::creating(function (Invoice $invoice) {
            if (empty($invoice->invoice_number)) {
                $seq = (int) self::max('id') + 1001;
                $invoice->invoice_number = 'WFT-'.now()->format('Y').'-'.$seq;
            }
            if (empty($invoice->share_token)) {
                $invoice->share_token = Str::random(48);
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

    public function dispatcher(): BelongsTo
    {
        return $this->belongsTo(Dispatcher::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function trailer(): BelongsTo
    {
        return $this->belongsTo(Trailer::class);
    }
}
