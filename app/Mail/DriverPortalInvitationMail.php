<?php

namespace App\Mail;

use App\Models\Driver;
use App\Models\DriverAccount;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DriverPortalInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Driver $driver,
        public DriverAccount $account,
        public string $loginUrl,
        public ?string $plainPassword,
        public bool $mustChangePassword,
        public string $actionLabel = 'Driver Portal Invitation',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "{$this->actionLabel} — Wright Finder Trans Driver Portal ({$this->driver->driver_uid})",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.driver-portal-invitation',
        );
    }
}
