<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Dispatcher extends Model
{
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
        'assignment_scope',
        'management_level',
        'permissions',
        'registration_status',
        'status',
        'created_by',
        'approved_by',
        'approved_at',
        'rejection_reason',
    ];

    protected $casts = [
        'permissions' => 'array',
        'approved_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Dispatcher $dispatcher) {
            if (empty($dispatcher->dispatcher_uid)) {
                $lastId = (int) self::max('id') + 1;
                $dispatcher->dispatcher_uid = 'WFT-DP-'.str_pad((string) $lastId, 5, '0', STR_PAD_LEFT);
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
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
