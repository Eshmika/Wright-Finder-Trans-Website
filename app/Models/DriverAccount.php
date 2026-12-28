<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class DriverAccount extends Authenticatable
{
    use Notifiable;

    protected $table = 'driver_accounts';

    protected $fillable = [
        'driver_id',
        'username',
        'email',
        'password',
        'must_change_password',
        'is_suspended',
        'suspended_at',
        'invitation_sent_at',
        'last_login_at',
        'last_login_ip',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'must_change_password' => 'boolean',
            'is_suspended' => 'boolean',
            'suspended_at' => 'datetime',
            'invitation_sent_at' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function authActivityLogs(): HasMany
    {
        return $this->hasMany(AuthActivityLog::class, 'driver_account_id')->latest();
    }
}
