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

    /**
     * Auto-generate default Driver Username from First Name + Last Name Initial (e.g. "John Doe" -> "johnd").
     * Appends a counter suffix if that username is already taken in `driver_accounts`.
     */
    public static function generateDefaultUsername(string $fullLegalName, ?int $ignoreAccountId = null): string
    {
        $parts = preg_split('/\s+/', trim($fullLegalName)) ?: [];
        $first = preg_replace('/[^a-z0-9]/', '', strtolower($parts[0] ?? 'driver')) ?: 'driver';
        $lastInitial = '';
        if (count($parts) > 1) {
            $last = preg_replace('/[^a-z0-9]/', '', strtolower($parts[count($parts) - 1] ?? ''));
            $lastInitial = substr($last, 0, 1);
        }

        $base = $first.$lastInitial;
        $candidate = $base;
        $counter = 2;

        while (
            self::where('username', $candidate)
                ->when($ignoreAccountId, fn ($q) => $q->where('id', '!=', $ignoreAccountId))
                ->exists()
        ) {
            $candidate = $base.$counter;
            $counter++;
        }

        return $candidate;
    }

    /**
     * Generate a numbers-only temporary password (e.g. 8-digit numeric code).
     */
    public static function generateNumericTempPassword(int $digits = 8): string
    {
        $min = (int) pow(10, max($digits - 1, 1));
        $max = (int) pow(10, $digits) - 1;

        return (string) random_int($min, $max);
    }
}
