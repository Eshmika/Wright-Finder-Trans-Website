<?php

namespace App\Mail;

use App\Models\Dispatcher;
use App\Models\DispatcherAccount;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DispatcherPortalInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Dispatcher $dispatcher,
        public DispatcherAccount $account,
        public string $loginUrl,
        public ?string $plainPassword,
        public bool $mustChangePassword,
        public string $actionLabel = 'Dispatcher Portal Invitation',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "{$this->actionLabel} — Wright Finder Trans Dispatcher Portal ({$this->dispatcher->dispatcher_uid})",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.dispatcher-portal-invitation',
        );
    }
}
