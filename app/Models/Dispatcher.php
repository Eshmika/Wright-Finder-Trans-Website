<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Dispatcher extends Model
{
    use SoftDeletes;
    public const ASSIGNMENT_SCOPES = [
        'specific_vehicles' => 'Select Specific Vehicles',
        'entire_company_fleet' => 'Entire Company Fleet',
        'specific_drivers' => 'Select Specific Drivers',
        'all_company_drivers' => 'All Company Drivers',
        'full_company_management' => 'Full Company Management',
    ];

    public const MANAGEMENT_LEVELS = [
        'standard_dispatcher' => [
            'label' => 'Standard Dispatcher',
            'description' => 'View and manage assigned vehicles and drivers.',
            'default_permissions' => [
                'view_vehicles',
                'view_drivers',
                'view_dispatch_info',
                'manage_dispatch_operations',
            ],
        ],
        'fleet_manager' => [
            'label' => 'Fleet Manager',
            'description' => 'Manage all company vehicles and drivers.',
            'default_permissions' => [
                'view_vehicles',
                'manage_vehicles',
                'view_drivers',
                'manage_drivers',
                'view_dispatch_info',
                'manage_dispatch_operations',
                'view_financial_info',
            ],
        ],
        'custom' => [
            'label' => 'Custom Permissions',
            'description' => 'Select specific access below.',
            'default_permissions' => [
                'view_vehicles',
                'view_drivers',
                'view_dispatch_info',
            ],
        ],
    ];

    public const PERMISSIONS = [
        'view_vehicles' => 'View Vehicles',
        'manage_vehicles' => 'Manage Vehicles',
        'view_drivers' => 'View Drivers',
        'manage_drivers' => 'Manage Drivers',
        'view_dispatch_info' => 'View Dispatch Info',
        'manage_dispatch_operations' => 'Manage Dispatch Operations',
        'view_financial_info' => 'View Financial Information',
    ];

    protected $fillable = [
        'dispatcher_uid',
        'user_id',
        'company_id',
        'full_legal_name',
        'phone',
        'email',
        'address',
        'hire_date',
        'emergency_contact_name',
        'emergency_contact_relationship',
        'emergency_contact_phone',
        'assignment_scope',
        'management_level',
        'permissions',
        'registration_status',
        'status',
        'archived_at',
        'created_by',
        'approved_by',
        'approved_at',
        'rejection_reason',
    ];

    protected $casts = [
        'permissions' => 'array',
        'approved_at' => 'datetime',
        'hire_date' => 'date:Y-m-d',
        'archived_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Dispatcher $dispatcher) {
            if (empty($dispatcher->dispatcher_uid)) {
                $dispatcher->dispatcher_uid = self::generateUid();
            }
            if (empty($dispatcher->hire_date)) {
                $dispatcher->hire_date = now()->toDateString();
            }
        });
    }

    public static function generateUid(): string
    {
        do {
            $uid = 'Dsp-'.random_int(1000, 9999);
        } while (self::withTrashed()->where('dispatcher_uid', $uid)->exists());

        return $uid;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function portalAccount(): HasOne
    {
        return $this->hasOne(DispatcherAccount::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function paymentAgreements(): HasMany
    {
        return $this->hasMany(DispatcherPaymentAgreement::class)->latest();
    }

    public function activePaymentAgreement(): HasOne
    {
        return $this->hasOne(DispatcherPaymentAgreement::class)->where('is_active', true)->latestOfMany();
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(DispatcherAssignment::class)->latest('assigned_at');
    }

    public function activeAssignments(): HasMany
    {
        return $this->hasMany(DispatcherAssignment::class)->whereNull('unassigned_at')->latest('assigned_at');
    }
}
