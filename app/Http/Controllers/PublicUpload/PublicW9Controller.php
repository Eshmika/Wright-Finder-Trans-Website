<?php

namespace App\Http\Controllers\PublicUpload;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\W9Submission;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PublicW9Controller extends Controller
{
    public function show(string $token): Response
    {
        $w9 = W9Submission::with('company')->where('token', $token)->firstOrFail();

        if ($w9->isExpired() && ! in_array($w9->status, ['Submitted', 'Approved'], true)) {
            return Inertia::render('Public/W9Form', [
                'expired' => true,
                'w9' => $w9,
                'company' => $w9->company,
                'taxClassifications' => W9Submission::TAX_CLASSIFICATIONS,
            ]);
        }

        return Inertia::render('Public/W9Form', [
            'expired' => false,
            'w9' => $w9,
            'company' => $w9->company,
            'taxClassifications' => W9Submission::TAX_CLASSIFICATIONS,
            'flashSuccess' => session('success'),
        ]);
    }

    public function submit(Request $request, string $token): RedirectResponse
    {
        $w9 = W9Submission::with('company')->where('token', $token)->firstOrFail();
        abort_if($w9->isExpired(), 410, 'This W-9 signing link has expired. Please request a fresh link from Wright Finder Trans.');
        abort_if($w9->status === 'Approved', 422, 'This W-9 form has already been approved.');

        $validated = $request->validate([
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
            'ssn_digits' => [
                'nullable',
                'required_if:tin_type,ssn',
                function (string $attribute, mixed $value, \Closure $fail) use ($request) {
                    if ($request->input('tin_type') !== 'ssn') {
                        return;
                    }
                    $digits = preg_replace('/\D+/', '', (string) $value);
                    if (strlen($digits) !== 9) {
                        $fail('Social Security Number must contain exactly 9 digits.');
                    }
                },
            ],
            'ein_digits' => [
                'nullable',
                'required_if:tin_type,ein',
                function (string $attribute, mixed $value, \Closure $fail) use ($request) {
                    if ($request->input('tin_type') !== 'ein') {
                        return;
                    }
                    $digits = preg_replace('/\D+/', '', (string) $value);
                    if (strlen($digits) !== 9) {
                        $fail('Employer Identification Number must contain exactly 9 digits.');
                    }
                },
            ],

            'signature_type' => ['required', Rule::in(['draw', 'type'])],
            'signature_data' => ['nullable', 'required_if:signature_type,draw', 'string'],
            'signature_typed_name' => ['nullable', 'required_if:signature_type,type', 'string', 'max:255'],
            'signed_date' => ['required', 'date'],
        ]);

        $ssnClean = $validated['tin_type'] === 'ssn' ? preg_replace('/\D+/', '', (string) ($validated['ssn_digits'] ?? '')) : null;
        $einClean = $validated['tin_type'] === 'ein' ? preg_replace('/\D+/', '', (string) ($validated['ein_digits'] ?? '')) : null;

        $w9->update([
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
            'requester_name_address' => ($validated['requester_name_address'] ?? null) ?: $w9->requester_name_address,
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
        ]);

        // Reflect immediately in Business Documents & Compliance Review as Pending Review
        $company = $w9->company;
        if ($company) {
            CompanyDocument::updateOrCreate(
                [
                    'company_id' => $company->id,
                    'document_type' => 'w9_form',
                ],
                [
                    'file_name' => "Digital_W9_{$company->company_uid} (Pending Admin Review)",
                    'uploaded_at' => now(),
                    'status' => 'Pending Review',
                    'admin_notes' => 'Digital Form W-9 completed & signed by owner — awaiting Admin review & A4 PDF approval.',
                ]
            );
            $company->syncRegistrationStatus();

            AuditLog::record(
                'company',
                $company->id,
                'Digital W-9 Submitted',
                "Digital Form W-9 completed & e-signed by {$validated['line1_name']} (IP: {$request->ip()}). Ready for Admin review."
            );
        }

        return back()->with('success', 'Thank you! Your signed Form W-9 has been submitted to Wright Finder Trans LLC for Admin review and approval.');
    }
}
