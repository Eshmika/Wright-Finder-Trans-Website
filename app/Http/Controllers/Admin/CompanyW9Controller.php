<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\W9RequestMail;
use App\Models\AuditLog;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\W9Submission;
use App\Services\GoogleDriveService;
use App\Services\W9PdfService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CompanyW9Controller extends Controller
{
    public function __construct(
        private W9PdfService $pdfService,
        private GoogleDriveService $driveService,
    ) {}

    private function buildDefaultRequesterText(?int $userId): string
    {
        $wft = Company::findOrCreateWftCompany($userId);

        return trim("{$wft->legal_name}\n{$wft->address}\n{$wft->phone}");
    }

    /**
     * Send a digital Form W-9 (Rev. March 2024) signing request via email to the company owner.
     */
    public function send(Request $request, Company $company): RedirectResponse
    {
        $validated = $request->validate([
            'recipient_email' => ['required', 'email', 'max:255'],
            'message' => ['nullable', 'string', 'max:1000'],
        ]);

        $w9 = W9Submission::create([
            'company_id' => $company->id,
            'recipient_email' => strtolower(trim($validated['recipient_email'])),
            'line1_name' => $company->legal_name,
            'line2_business_name' => $company->dba_name,
            'address_line' => $company->address,
            'requester_name_address' => $this->buildDefaultRequesterText($request->user()?->id),
            'ein_digits' => $company->ein_number ? preg_replace('/\D+/', '', $company->ein_number) : null,
            'tin_type' => 'ein',
            'status' => 'Sent',
            'created_by' => $request->user()?->id,
        ]);

        $signUrl = route('public.w9.show', ['token' => $w9->token]);
        $emailSent = false;

        try {
            Mail::to($w9->recipient_email)->send(new W9RequestMail(
                company: $company,
                w9: $w9,
                signUrl: $signUrl,
                customMessage: ($validated['message'] ?? null) ?: null,
            ));
            $emailSent = true;
        } catch (\Throwable) {
            $emailSent = false;
        }

        AuditLog::record(
            'company',
            $company->id,
            'Digital W-9 Sent',
            "Digital Form W-9 signing link sent to {$w9->recipient_email}."
        );

        $msg = $emailSent
            ? "Digital Form W-9 signing link emailed to {$w9->recipient_email}."
            : "Digital Form W-9 signing link generated for {$w9->recipient_email}. Copy & share the link below.";

        return back()
            ->with('success', $msg)
            ->with('generatedW9Link', $signUrl);
    }

    /**
     * Open the digital Form W-9 in Admin (either to fill directly or review/approve a submitted W-9).
     */
    public function show(Request $request, Company $company, ?W9Submission $w9 = null): Response
    {
        if ($w9) {
            abort_unless($w9->company_id === $company->id, 404);
            $w9->load('reviewer:id,name');
        } else {
            $w9 = $company->latestW9Submission()->with('reviewer:id,name')->first();
        }

        return Inertia::render('Admin/Registration/W9Review', [
            'company' => $company,
            'w9' => $w9,
            'defaultRequester' => $this->buildDefaultRequesterText($request->user()?->id),
            'taxClassifications' => W9Submission::TAX_CLASSIFICATIONS,
            'isAdmin' => $request->user()?->isAdmin() ?? false,
            'signUrl' => $w9 ? route('public.w9.show', ['token' => $w9->token]) : null,
            'flashSuccess' => session('success'),
        ]);
    }

    /**
     * Save or update a digital Form W-9 directly from Admin (e.g. filled in-office with owner).
     */
    public function save(Request $request, Company $company): RedirectResponse
    {
        $validated = $request->validate([
            'w9_id' => ['nullable', 'integer'],
            'line1_name' => ['required', 'string', 'max:255'],
            'line2_business_name' => ['nullable', 'string', 'max:255'],
            'tax_classification' => ['required', Rule::in(array_keys(W9Submission::TAX_CLASSIFICATIONS))],
            'llc_tax_code' => ['nullable', 'required_if:tax_classification,llc', Rule::in(['C', 'S', 'P', 'c', 's', 'p'])],
            'other_tax_description' => ['nullable', 'required_if:tax_classification,other', 'string', 'max:255'],
            'has_foreign_partners' => ['nullable', 'boolean'],
            'exempt_payee_code' => ['nullable', 'string', 'max:30'],
            'fatca_exemption_code' => ['nullable', 'string', 'max:30'],
            'address_line' => ['required', 'string', 'max:255'],
            'city_state_zip' => ['required', 'string', 'max:255'],
            'requester_name_address' => ['nullable', 'string', 'max:500'],
            'account_numbers' => ['nullable', 'string', 'max:255'],
            'tin_type' => ['required', Rule::in(['ssn', 'ein'])],
            'ssn_digits' => ['nullable', 'required_if:tin_type,ssn', 'string', 'max:20'],
            'ein_digits' => ['nullable', 'required_if:tin_type,ein', 'string', 'max:20'],
            'signature_type' => ['required', Rule::in(['draw', 'type'])],
            'signature_data' => ['nullable', 'required_if:signature_type,draw', 'string'],
            'signature_typed_name' => ['nullable', 'required_if:signature_type,type', 'string', 'max:255'],
            'signed_date' => ['required', 'date'],
        ]);

        $ssnClean = $validated['tin_type'] === 'ssn' ? preg_replace('/\D+/', '', (string) ($validated['ssn_digits'] ?? '')) : null;
        $einClean = $validated['tin_type'] === 'ein' ? preg_replace('/\D+/', '', (string) ($validated['ein_digits'] ?? '')) : null;

        if ($validated['tin_type'] === 'ssn' && strlen((string) $ssnClean) !== 9) {
            return back()->withErrors(['ssn_digits' => 'Social Security Number must contain exactly 9 digits.']);
        }
        if ($validated['tin_type'] === 'ein' && strlen((string) $einClean) !== 9) {
            return back()->withErrors(['ein_digits' => 'Employer Identification Number must contain exactly 9 digits.']);
        }

        $payload = [
            'company_id' => $company->id,
            'recipient_email' => $company->email,
            'line1_name' => $validated['line1_name'],
            'line2_business_name' => ($validated['line2_business_name'] ?? null) ?: null,
            'tax_classification' => $validated['tax_classification'],
            'llc_tax_code' => $validated['tax_classification'] === 'llc' ? strtoupper((string) ($validated['llc_tax_code'] ?? '')) : null,
            'other_tax_description' => $validated['tax_classification'] === 'other' ? (($validated['other_tax_description'] ?? null) ?: null) : null,
            'has_foreign_partners' => $request->boolean('has_foreign_partners'),
            'exempt_payee_code' => ($validated['exempt_payee_code'] ?? null) ?: null,
            'fatca_exemption_code' => ($validated['fatca_exemption_code'] ?? null) ?: null,
            'address_line' => $validated['address_line'],
            'city_state_zip' => $validated['city_state_zip'],
            'requester_name_address' => ($validated['requester_name_address'] ?? null) ?: $this->buildDefaultRequesterText($request->user()?->id),
            'account_numbers' => ($validated['account_numbers'] ?? null) ?: null,
            'tin_type' => $validated['tin_type'],
            'ssn_digits' => $ssnClean,
            'ein_digits' => $einClean,
            'signature_type' => $validated['signature_type'],
            'signature_data' => ($validated['signature_data'] ?? null) ?: null,
            'signature_typed_name' => ($validated['signature_typed_name'] ?? null) ?: null,
            'signed_date' => $validated['signed_date'],
            'signer_ip' => $request->ip(),
            'submitted_at' => now(),
            'status' => 'Submitted',
            'admin_notes' => null,
        ];

        $w9 = ! empty($validated['w9_id'])
            ? W9Submission::where('company_id', $company->id)->find($validated['w9_id'])
            : null;

        if ($w9) {
            $w9->update($payload);
        } else {
            $payload['created_by'] = $request->user()?->id;
            $w9 = W9Submission::create($payload);
        }

        CompanyDocument::updateOrCreate(
            ['company_id' => $company->id, 'document_type' => 'w9_form'],
            [
                'file_name' => "Digital_W9_{$company->company_uid} (Pending Admin Review)",
                'uploaded_at' => now(),
                'status' => 'Pending Review',
                'admin_notes' => 'Digital Form W-9 saved — ready for Admin review & A4 PDF approval.',
            ]
        );
        $company->syncRegistrationStatus();

        return redirect()
            ->route('admin.companies.w9.show', [$company, $w9])
            ->with('success', 'Digital Form W-9 saved to database. Review below and click Approve to export A4 PDF & upload to Google Drive.');
    }

    /**
     * Admin approves a completed W-9 -> generates A4 PDF -> uploads to Google Drive ->
     * links directly in Business Documents & Compliance Review (`company_documents` w9_form = Approved)!
     */
    public function approve(Request $request, Company $company, W9Submission $w9): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can approve a Form W-9.');
        abort_unless($w9->company_id === $company->id, 404);

        $validated = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        // 1. Render single-page A4 PDF of the completed & signed Form W-9
        $pdfBytes = $this->pdfService->generateA4Pdf($w9);
        $fileName = $this->pdfService->buildFileName($w9);

        // 2. Upload A4 PDF directly to Google Drive
        $meta = $this->driveService->uploadContent(
            binaryContent: $pdfBytes,
            fileName: $fileName,
            mimeType: 'application/pdf',
            subFolder: "Companies/{$company->company_uid}",
            prefix: 'w9_form'
        );

        // 3. Update W9Submission record
        $w9->update([
            'status' => 'Approved',
            'admin_notes' => ($validated['admin_notes'] ?? null) ?: null,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
            'pdf_file_name' => $meta['file_name'],
            'google_drive_file_id' => $meta['google_drive_file_id'],
            'google_drive_url' => $meta['google_drive_url'],
        ]);

        // 4. Sync directly into Business Documents & Compliance Review (`company_documents`)
        CompanyDocument::updateOrCreate(
            [
                'company_id' => $company->id,
                'document_type' => 'w9_form',
            ],
            [
                'file_name' => $meta['file_name'],
                'file_size' => $meta['file_size'],
                'mime_type' => 'application/pdf',
                'google_drive_file_id' => $meta['google_drive_file_id'],
                'google_drive_url' => $meta['google_drive_url'],
                'local_path' => null,
                'uploaded_at' => now(),
                'status' => 'Approved',
                'admin_notes' => ($validated['admin_notes'] ?? null) ?: 'Digital Form W-9 approved, exported as A4 PDF, and uploaded to Google Drive.',
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]
        );

        $company->syncRegistrationStatus();

        AuditLog::record(
            'company',
            $company->id,
            'Digital W-9 Approved & Exported to Google Drive',
            "Approved Form W-9 for {$company->legal_name}; A4 PDF ({$meta['file_name']}) uploaded to Google Drive."
        );

        return redirect()
            ->route('admin.companies.show', $company)
            ->with('success', "Form W-9 approved, exported as A4 PDF ({$meta['file_name']}), uploaded to Google Drive, and linked in Business Documents & Compliance Review!");
    }

    /**
     * Admin rejects a submitted W-9 and optionally re-emails the signing link with correction notes.
     */
    public function reject(Request $request, Company $company, W9Submission $w9): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can reject a Form W-9.');
        abort_unless($w9->company_id === $company->id, 404);

        $validated = $request->validate([
            'admin_notes' => ['required', 'string', 'max:1000'],
            'resend_email' => ['nullable', 'boolean'],
        ]);

        $w9->update([
            'status' => 'Rejected',
            'admin_notes' => $validated['admin_notes'],
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
            'expires_at' => now()->addDays(14),
        ]);

        CompanyDocument::updateOrCreate(
            ['company_id' => $company->id, 'document_type' => 'w9_form'],
            [
                'status' => 'Rejected',
                'admin_notes' => $validated['admin_notes'],
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]
        );
        $company->syncRegistrationStatus();

        if ($request->boolean('resend_email', true) && ($w9->recipient_email || $company->email)) {
            $recipient = $w9->recipient_email ?: $company->email;
            try {
                Mail::to($recipient)->send(new W9RequestMail(
                    company: $company,
                    w9: $w9,
                    signUrl: route('public.w9.show', ['token' => $w9->token]),
                    customMessage: "Your Form W-9 requires a correction before approval: {$validated['admin_notes']}. Please update and re-sign using the link below.",
                ));
            } catch (\Throwable) {
                // Safe fallback
            }
        }

        AuditLog::record(
            'company',
            $company->id,
            'Digital W-9 Rejected',
            "Form W-9 rejected by Admin: {$validated['admin_notes']}"
        );

        return back()->with('success', 'Form W-9 marked as Rejected and correction request sent to the company owner.');
    }

    /**
     * Export / Download A4 PDF directly in the browser for preview or printing.
     */
    public function exportPdf(Request $request, Company $company, W9Submission $w9): HttpResponse
    {
        abort_unless($w9->company_id === $company->id, 404);

        $pdfBytes = $this->pdfService->generateA4Pdf($w9);
        $fileName = $this->pdfService->buildFileName($w9);
        $disposition = $request->boolean('download') ? 'attachment' : 'inline';

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "{$disposition}; filename=\"{$fileName}\"",
        ]);
    }
}
