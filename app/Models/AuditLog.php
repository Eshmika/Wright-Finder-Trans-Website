<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLog extends Model
{
    protected $fillable = [
        'auditable_type',
        'auditable_id',
        'action',
        'details',
        'old_values',
        'new_values',
        'performed_by',
        'ip_address',
    ];

    protected $casts = [
        'old_values' => 'array',
        'new_values' => 'array',
    ];

    public function performer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'performed_by');
    }

    public static function record(
        string $auditableType,
        int $auditableId,
        string $action,
        ?string $details = null,
        ?array $oldValues = null,
        ?array $newValues = null,
        ?int $performedBy = null,
        ?string $ip = null,
    ): self {
        return self::create([
            'auditable_type' => $auditableType,
            'auditable_id' => $auditableId,
            'action' => $action,
            'details' => $details,
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'performed_by' => $performedBy ?? auth()->id(),
            'ip_address' => $ip ?? request()?->ip(),
        ]);
    }
}
