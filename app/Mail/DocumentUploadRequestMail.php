<?php

namespace App\Mail;

use App\Models\Company;
use App\Models\DocumentUploadLink;
use App\Models\Driver;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DocumentUploadRequestMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  array<int, string>  $requestedDocumentLabels
     */
    public function __construct(
        public DocumentUploadLink $uploadLink,
        public string $recipientName,
        public string $profileName,
        public string $profileUid,
        public string $uploadUrl,
        public array $requestedDocumentLabels = [],
    ) {}

    public function envelope(): Envelope
    {
        $prefix = $this->uploadLink->target_type === 'company'
            ? 'Business Document Upload Request'
            : 'Driver Document Upload Request';

        return new Envelope(
            subject: "{$prefix} — {$this->profileName} ({$this->profileUid})",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.document-upload-request',
        );
    }

    /**
     * Resolve human-readable labels for requested document keys.
     *
     * @param  array<int, string>  $keys
     * @return array<int, string>
     */
    public static function resolveLabels(string $targetType, array $keys): array
    {
        $map = $targetType === 'company'
            ? Company::ALL_DOCUMENT_TYPES
            : Driver::ALL_DOCUMENT_TYPES;

        $labels = [];
        foreach ($keys as $key) {
            if (isset($map[$key])) {
                $labels[] = $map[$key];
            }
        }

        return $labels ?: array_values($map);
    }
}
