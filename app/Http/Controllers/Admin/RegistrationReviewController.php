<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\DocumentUploadRequestMail;
use App\Models\Company;
use App\Models\DocumentUploadLink;
use App\Models\Driver;
use App\Models\RegistrationSubmission;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationReviewController extends Controller
{
    public function index(Request $request): Response
    {
        $submissions = RegistrationSubmission::with([
            'company.documents',
            'company.activeServiceAgreement',
            'company.expensePreferences',
            'company.vehicles.activeFinancialRecord',
            'company.vehicles.trailers.activeFinancialRecord',
            'driver.documents',
            'driver.activePaymentSetup',
            'vehicle.activeFinancialRecord',
            'vehicle.trailers.activeFinancialRecord',
            'vehicle.serviceAgreements',
            'dispatcher.activePaymentAgreement',
            'dispatcher.activeAssignments.vehicle:id,vehicle_uid,unit_number,vehicle_type,year,make,model',
            'dispatcher.activeAssignments.driver:id,driver_uid,full_legal_name',
            'reviewer:id,name',
        ])
            ->latest()
            ->take(100)
            ->get();

        return Inertia::render('Admin/Registration/ReviewQueue', [
            'submissions' => $submissions,
            'registrationTypeLabels' => RegistrationSubmission::REGISTRATION_TYPES,
            'counts' => [
                'all' => RegistrationSubmission::count(),
                'pending_review' => RegistrationSubmission::where('status', 'Pending Review')->count(),
                'pending_documents' => RegistrationSubmission::where('status', 'Pending Documents')->count(),
                'approved' => RegistrationSubmission::where('status', 'Approved')->count(),
                'rejected' => RegistrationSubmission::where('status', 'Rejected')->count(),
            ],
            'canApprove' => $request->user()?->isAdmin() ?? false,
            'flashSuccess' => session('success'),
            'generatedUploadLink' => session('generatedUploadLink'),
        ]);
    }

    public function approve(Request $request, RegistrationSubmission $submission): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can approve registrations.');

        $validated = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $userId = $request->user()->id;

        $submission->update([
            'status' => 'Approved',
            'admin_notes' => $validated['admin_notes'] ?? $submission->admin_notes,
            'reviewed_by' => $userId,
            'reviewed_at' => now(),
        ]);

        if ($submission->company && ! $submission->company->is_wft_company) {
            $submission->company->update([
                'registration_status' => 'Approved',
                'approved_by' => $userId,
                'approved_at' => now(),
                'rejection_reason' => null,
            ]);
        }

        if ($submission->driver) {
            $submission->driver->update([
                'registration_status' => 'Approved',
                'approved_by' => $userId,
                'approved_at' => now(),
                'rejection_reason' => null,
            ]);
        }

        if ($submission->vehicle) {
            $submission->vehicle->update([
                'registration_status' => 'Approved',
            ]);
        }

        if ($submission->dispatcher) {
            $submission->dispatcher->update([
                'registration_status' => 'Approved',
                'approved_by' => $userId,
                'approved_at' => now(),
                'rejection_reason' => null,
            ]);
        }

        return back()->with('success', "Submission {$submission->submission_uid} ({$submission->applicant_name}) has been approved.");
    }

    public function reject(Request $request, RegistrationSubmission $submission): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can reject registrations.');

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $userId = $request->user()->id;

        $submission->update([
            'status' => 'Rejected',
            'admin_notes' => $validated['reason'],
            'reviewed_by' => $userId,
            'reviewed_at' => now(),
        ]);

        if ($submission->company && ! $submission->company->is_wft_company) {
            $submission->company->update([
                'registration_status' => 'Rejected',
                'rejection_reason' => $validated['reason'],
            ]);
        }

        if ($submission->driver) {
            $submission->driver->update([
                'registration_status' => 'Rejected',
                'rejection_reason' => $validated['reason'],
            ]);
        }

        if ($submission->vehicle) {
            $submission->vehicle->update([
                'registration_status' => 'Rejected',
            ]);
        }

        if ($submission->dispatcher) {
            $submission->dispatcher->update([
                'registration_status' => 'Rejected',
                'rejection_reason' => $validated['reason'],
            ]);
        }

        return back()->with('success', "Submission {$submission->submission_uid} marked as Rejected.");
    }

    public function requestMissingInfo(Request $request, RegistrationSubmission $submission): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can request missing registration information.');

        $validated = $request->validate([
            'message' => ['nullable', 'string', 'max:1000'],
            'recipient_email' => ['nullable', 'email', 'max:255'],
        ]);

        $userId = $request->user()->id;
        $note = ($validated['message'] ?? null) ?: 'Missing documents or additional information requested by Admin.';

        $submission->update([
            'status' => 'Pending Documents',
            'documents_status' => 'Documents Pending',
            'admin_notes' => $note,
            'reviewed_by' => $userId,
            'reviewed_at' => now(),
        ]);

        $generatedLinkUrl = null;

        // Generate secure upload link for Company or Driver if applicable
        if ($submission->company && ! $submission->company->is_wft_company) {
            $company = $submission->company;
            $company->update(['registration_status' => 'Pending Documents']);
            $recipient = ($validated['recipient_email'] ?? null) ?: $company->email;

            $link = DocumentUploadLink::create([
                'target_type' => 'company',
                'target_id' => $company->id,
                'recipient_email' => $recipient,
                'requested_documents' => array_keys(Company::ALL_DOCUMENT_TYPES),
                'message' => $note,
                'created_by' => $userId,
            ]);
            $generatedLinkUrl = route('public.document-upload.show', ['token' => $link->token]);

            if ($recipient) {
                try {
                    Mail::to($recipient)->send(new DocumentUploadRequestMail(
                        uploadLink: $link,
                        recipientName: $company->owner_full_name,
                        profileName: $company->legal_name,
                        profileUid: $company->company_uid,
                        uploadUrl: $generatedLinkUrl,
                        requestedDocumentLabels: DocumentUploadRequestMail::resolveLabels('company', $link->requested_documents ?? []),
                    ));
                } catch (\Throwable) {
                    // Link is still generated and shown to admin
                }
            }
        } elseif ($submission->driver) {
            $driver = $submission->driver;
            $driver->update(['registration_status' => 'Pending Documents']);
            $recipient = ($validated['recipient_email'] ?? null) ?: $driver->email;

            $link = DocumentUploadLink::create([
                'target_type' => 'driver',
                'target_id' => $driver->id,
                'recipient_email' => $recipient,
                'requested_documents' => array_keys(Driver::ALL_DOCUMENT_TYPES),
                'message' => $note,
                'created_by' => $userId,
            ]);
            $generatedLinkUrl = route('public.document-upload.show', ['token' => $link->token]);

            if ($recipient) {
                try {
                    Mail::to($recipient)->send(new DocumentUploadRequestMail(
                        uploadLink: $link,
                        recipientName: $driver->full_legal_name,
                        profileName: $driver->full_legal_name,
                        profileUid: $driver->driver_uid,
                        uploadUrl: $generatedLinkUrl,
                        requestedDocumentLabels: DocumentUploadRequestMail::resolveLabels('driver', $link->requested_documents ?? []),
                    ));
                } catch (\Throwable) {
                    // Safe fallback
                }
            }
        }

        return back()
            ->with('success', "Missing information requested for {$submission->submission_uid}. Status updated to Pending Documents.")
            ->with('generatedUploadLink', $generatedLinkUrl);
    }
}
