<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompanyExpensePreference extends Model
{
    public const EXPENSE_TYPES = [
        'fuel_gas' => 'Fuel / Gas',
        'repairs' => 'Repairs',
        'maintenance' => 'Maintenance',
        'towing' => 'Towing',
        'tires' => 'Tires',
        'tolls' => 'Tolls',
        'insurance' => 'Insurance',
        'driver_cash_advance' => 'Driver Cash Advances / Credit',
    ];

    protected $fillable = [
        'company_id',
        'vehicle_id',
        'expense_type',
        'wft_managed',
        'payment_frequency',
        'due_date_mode',
        'payment_due_date',
        'is_active',
        'notes',
    ];

    protected $casts = [
        'wft_managed' => 'boolean',
        'payment_due_date' => 'date:Y-m-d',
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
