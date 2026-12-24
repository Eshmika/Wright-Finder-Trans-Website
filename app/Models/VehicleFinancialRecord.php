<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleFinancialRecord extends Model
{
    public const OWNERSHIP_TYPES = [
        'Financed',
        'Leased',
        'Rented',
    ];

    public const FREQUENCIES = [
        'Weekly',
        'Bi-Weekly',
        'Monthly',
    ];

    protected $fillable = [
        'vehicle_id',
        'ownership_type',
        'lender_or_company',
        'payment_amount',
        'payment_frequency',
        'start_date',
        'end_date',
        'payment_due_date',
        'wft_managed',
        'effective_from',
        'effective_to',
        'is_active',
        'notes',
    ];

    protected $casts = [
        'payment_amount' => 'decimal:2',
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
        'payment_due_date' => 'date:Y-m-d',
        'effective_from' => 'date:Y-m-d',
        'effective_to' => 'date:Y-m-d',
        'wft_managed' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
