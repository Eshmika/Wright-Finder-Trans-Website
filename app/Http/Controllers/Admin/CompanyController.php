<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\DocumentUploadRequestMail;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\DocumentUploadLink;
use App\Models\Vehicle;
use App\Services\GoogleDriveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CompanyController extends Controller
{
    public function __construct(private GoogleDriveService $driveService) {}

    public function show(Company $company): Response
    {
        $company->load([
            'documents.reviewer:id,name',
            'drivers.currentVehicle:id,vehicle_uid,unit_number,vehicle_type',
            'drivers.activePaymentSetup',
            'vehicles',
            'uploadLinks' => fn ($q) => $q->latest()->take(5),
        ]);

        return Inertia::render('Admin/Registration/CompanyShow', [
            'company' => $company,
            'documentTypes' => Company::ALL_DOCUMENT_TYPES,
            'documentStatuses' => CompanyDocument::STATUSES,
            'vehicleTypes' => Vehicle::VEHICLE_TYPES,
            'googleDriveConfigured' => $this->driveService->isConfigured(),
            'flashSuccess' => session('success'),
            'generatedUploadLink' => session('generatedUploadLink'),
        ]);
    }

    public function uploadDocument(Request $request, Company $company): RedirectResponse
    {
        $validated = $request->validate([
            'document_type' => ['required', Rule::in(array_keys(Company::ALL_DOCUMENT_TYPES))],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'expires_at' => ['nullable', 'date'],
        ]);

        $meta = $this->driveService->uploadFile(
            $request->file('file'),
            "Companies/{$company->company_uid}",
            $validated['document_type']
        );

        CompanyDocument::updateOrCreate(
            [
                'company_id' => $company->id,
                'document_type' => $validated['document_type'],
            ],
            [
                'file_name' => $meta['file_name'],
                'file_size' => $meta['file_size'],
                'mime_type' => $meta['mime_type'],
                'google_drive_file_id' => $meta['google_drive_file_id'],
                'google_drive_url' => $meta['google_drive_url'],
                'local_path' => $meta['local_path'],
                'uploaded_at' => now(),
                'expires_at' => $validated['expires_at'] ?? null,
                'status' => 'Uploaded',
                'admin_notes' => null,
            ]
        );

        $company->syncRegistrationStatus();

        return back()->with('success', Company::ALL_DOCUMENT_TYPES[$validated['document_type']].' uploaded and saved successfully.');
    }

    public function reviewDocument(Request $request, Company $company, CompanyDocument $document): RedirectResponse
    {
        abort_unless($document->company_id === $company->id, 404);

        $validated = $request->validate([
            'status' => ['required', Rule::in(CompanyDocument::STATUSES)],
            'expires_at' => ['nullable', 'date'],
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $document->update([
            'status' => $validated['status'],
            'expires_at' => $validated['expires_at'] ?? $document->expires_at,
            'admin_notes' => $validated['admin_notes'] ?? null,
            'reviewed_by' => $request->user()?->id,
            'reviewed_at' => now(),
        ]);

        $company->syncRegistrationStatus();

        return back()->with('success', 'Document status updated to '.$validated['status'].'.');
    }

    public function sendUploadLink(Request $request, Company $company): RedirectResponse
    {
        $validated = $request->validate([
            'recipient_email' => ['required', 'email', 'max:255'],
            'requested_documents' => ['nullable', 'array'],
            'message' => ['nullable', 'string', 'max:1000'],
        ]);

        $link = DocumentUploadLink::create([
            'target_type' => 'company',
            'target_id' => $company->id,
            'recipient_email' => $validated['recipient_email'],
            'requested_documents' => ! empty($validated['requested_documents'])
                ? $validated['requested_documents']
                : array_keys(Company::ALL_DOCUMENT_TYPES),
            'message' => $validated['message'] ?? "Please upload your required business documents for {$company->legal_name}.",
            'created_by' => $request->user()?->id,
        ]);

        $url = route('public.document-upload.show', ['token' => $link->token]);

        try {
            Mail::to($validated['recipient_email'])->send(new DocumentUploadRequestMail(
                uploadLink: $link,
                recipientName: $company->owner_full_name,
                profileName: $company->legal_name,
                profileUid: $company->company_uid,
                uploadUrl: $url,
                requestedDocumentLabels: DocumentUploadRequestMail::resolveLabels('company', $link->requested_documents ?? []),
            ));
        } catch (\Throwable) {
            // Link is still generated and shown to admin
        }

        return back()
            ->with('success', "Secure upload link created for {$validated['recipient_email']}.")
            ->with('generatedUploadLink', $url);
    }

    public function storeVehicle(Request $request, Company $company): RedirectResponse
    {
        $validated = $request->validate([
            'unit_number' => ['nullable', 'string', 'max:50'],
            'vehicle_type' => ['required', Rule::in(Vehicle::VEHICLE_TYPES)],
            'year' => ['required', 'integer', 'min:1980', 'max:2035'],
            'make' => ['required', 'string', 'max:80'],
            'model' => ['required', 'string', 'max:80'],
            'vin' => ['required', 'string', 'max:50', 'unique:vehicles,vin'],
            'license_plate' => ['required', 'string', 'max:40'],
            'registration_state' => ['required', 'string', 'max:20'],
            'ownership_type' => ['nullable', 'string', 'max:40'],
            'required_endorsements' => ['nullable', 'array'],
        ]);

        Vehicle::create([
            ...$validated,
            'company_id' => $company->id,
            'requires_cdl' => $validated['vehicle_type'] === 'Semi Truck',
            'required_license_class' => $validated['vehicle_type'] === 'Semi Truck' ? 'Class A' : null,
            'status' => 'Active',
        ]);

        return back()->with('success', 'Vehicle added to '.$company->legal_name.'.');
    }
}
