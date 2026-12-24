<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompanyDocument extends Model
{
    public const STATUSES = [
        'Uploaded',
        'Pending Review',
        'Approved',
        'Rejected',
        'Missing',
    ];

    protected $fillable = [
        'company_id',
        'document_type',
        'file_name',
        'file_size',
        'mime_type',
        'google_drive_file_id',
        'google_drive_url',
        'local_path',
        'uploaded_at',
        'expires_at',
        'status',
        'admin_notes',
        'reviewed_by',
        'reviewed_at',
    ];

    protected $casts = [
        'uploaded_at' => 'datetime',
        'expires_at' => 'date:Y-m-d',
        'reviewed_at' => 'datetime',
    ];

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
