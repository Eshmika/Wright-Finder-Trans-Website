<?php

namespace App\Mail;

use App\Models\Company;
use App\Models\W9Submission;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class W9RequestMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Company $company,
        public W9Submission $w9,
        public string $signUrl,
        public ?string $customMessage = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Action Required: Complete & Sign Form W-9 — {$this->company->legal_name} ({$this->company->company_uid})",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.w9-request',
        );
    }
}
