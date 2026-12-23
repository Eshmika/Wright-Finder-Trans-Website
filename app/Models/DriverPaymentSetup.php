<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DriverPaymentSetup extends Model
{
    public const PAYMENT_METHODS = [
        'percentage_of_load' => 'Percentage of Load',
        'fixed_weekly' => 'Fixed Weekly Pay',
        'per_load' => 'Per-Load Pay',
        'hourly' => 'Hourly Pay',
    ];

    protected $fillable = [
        'driver_id',
        'vehicle_type',
        'payment_method',
        'rate_amount',
        'payment_frequency',
        'effective_date',
        'agreement_file_name',
        'agreement_google_drive_file_id',
        'agreement_google_drive_url',
        'agreement_local_path',
        'is_active',
        'notes',
    ];

    protected $casts = [
        'rate_amount' => 'decimal:2',
        'effective_date' => 'date:Y-m-d',
        'is_active' => 'boolean',
    ];

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }
}
