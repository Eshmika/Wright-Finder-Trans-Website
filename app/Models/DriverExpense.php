<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DriverExpense extends Model
{
    public const ENTRY_TYPES = [
        'expense' => 'Expense (Fuel / Repairs / Tolls)',
        'credit' => 'Credit / Reimbursement (Detention / Layover)',
        'deduction' => 'Authorized Deduction',
        'advance' => 'Cash / Fuel Advance',
    ];

    public const CATEGORIES = [
        'gas_fuel' => 'Gas / Fuel',
        'credit' => 'Credit / Reimbursement',
        'load_payment' => 'Load Payment / Settlement',
        'detention' => 'Detention / Layover Pay',
        'repairs' => 'Repairs',
        'maintenance' => 'Maintenance',
        'tolls' => 'Tolls',
        'tires' => 'Tires',
        'towing' => 'Towing',
        'cash_advance' => 'Cash / Fuel Advance',
        'other' => 'Other',
    ];

    protected $fillable = [
        'driver_id',
        'company_id',
        'vehicle_id',
        'load_id',
        'entry_type',
        'category',
        'expense_date',
        'amount',
        'who_paid',
        'pickup_destination',
        'dropoff_destination',
        'location_label',
        'gps_latitude',
        'gps_longitude',
        'receipt_file_name',
        'receipt_google_drive_file_id',
        'receipt_google_drive_url',
        'status',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'expense_date' => 'date:Y-m-d',
        'amount' => 'decimal:2',
        'gps_latitude' => 'decimal:7',
        'gps_longitude' => 'decimal:7',
    ];

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function loadRecord(): BelongsTo
    {
        return $this->belongsTo(Load::class, 'load_id');
    }
}
