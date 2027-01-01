<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\DocumentUploadRequestMail;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\CompanyExpensePreference;
use App\Models\Driver;
use App\Models\DocumentUploadLink;
use App\Models\Trailer;
use App\Models\Vehicle;
use App\Services\GoogleDriveService;
use App\Services\VehicleRegistrationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CompanyController extends Controller
{
    public function __construct(
        private GoogleDriveService $driveService,
        private VehicleRegistrationService $vehicleService,
    ) {}

    public function show(Company $company): Response
    {
        $company->load([
            'documents.reviewer:id,name',
            'latestW9Submission.reviewer:id,name',
            'w9Submissions.reviewer:id,name',
            'drivers.currentVehicle:id,vehicle_uid,unit_number,vehicle_type',
            'drivers.activePaymentSetup',
            'ownerDriver:id,driver_uid,full_legal_name,email,owner_company_id',
            'vehicles.activeFinancialRecord',
            'vehicles.trailers.activeFinancialRecord',
            'trailers.activeFinancialRecord',
            'trailers.vehicle:id,vehicle_uid,unit_number',
            'activeServiceAgreement',
            'expensePreferences',
            'dispatcherAssignments' => fn ($q) => $q->whereNull('unassigned_at')->with([
                'dispatcher:id,dispatcher_uid,full_legal_name,email,management_level',
                'dispatcher.activePaymentAgreement',
                'vehicle:id,vehicle_uid,unit_number',
            ]),
            'uploadLinks' => fn ($q) => $q->latest()->take(5),
        ]);

        $unlinkedDrivers = Driver::whereNull('owner_company_id')
            ->orderBy('full_legal_name')
            ->get(['id', 'driver_uid', 'full_legal_name', 'email', 'company_id']);

        return Inertia::render('Admin/Registration/CompanyShow', [
            'company' => $company,
            'unlinkedDrivers' => $unlinkedDrivers,
            'documentTypes' => Company::ALL_DOCUMENT_TYPES,
            'documentStatuses' => CompanyDocument::STATUSES,
            'vehicleTypes' => Vehicle::VEHICLE_TYPES,
            'truckOwnershipTypes' => Vehicle::OWNERSHIP_TYPES,
            'trailerOwnershipTypes' => Trailer::OWNERSHIP_TYPES,
            'vehicleStatuses' => Vehicle::STATUSES,
            'expenseTypeLabels' => CompanyExpensePreference::EXPENSE_TYPES,
            'googleDriveConfigured' => $this->driveService->isConfigured(),
            'isAdmin' => request()->user()?->isAdmin() ?? false,
            'flashSuccess' => session('success'),
            'generatedUploadLink' => session('generatedUploadLink'),
            'generatedW9Link' => session('generatedW9Link'),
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
            'status' => ['nullable', Rule::in(Vehicle::STATUSES)],
            'ownership_type' => ['nullable', Rule::in(Vehicle::OWNERSHIP_TYPES)],
            'wft_manages_payment' => ['nullable', 'boolean'],
            'financial' => ['nullable', 'array'],
            'has_trailer' => ['nullable', 'boolean'],
            'trailer' => ['nullable', 'array'],
            'required_endorsements' => ['nullable', 'array'],
        ]);

        $res = $this->vehicleService->createVehicleWithOptionalTrailer(
            data: $validated,
            companyId: $company->id,
            createdBy: $request->user()?->id,
            ownershipScope: $company->is_wft_company ? 'wft_owned' : 'customer_owned',
            underWftAuthority: $company->is_wft_company,
            registrationStatus: 'Approved',
        );

        $msg = "Vehicle {$res['vehicle']->vehicle_uid} added to {$company->legal_name}.";
        if ($res['trailer']) {
            $msg .= " Trailer {$res['trailer']->trailer_uid} linked.";
        }

        return back()->with('success', $msg);
    }

    /**
     * Link a business owner to a Driver profile without creating duplicate people or losing business records.
     */
    public function linkOwnerAsDriver(Request $request, Company $company): RedirectResponse
    {
        $validated = $request->validate([
            'driver_id' => ['required', 'exists:drivers,id'],
        ]);

        $driver = Driver::findOrFail($validated['driver_id']);
        $driver->update([
            'is_business_owner' => true,
            'owner_company_id' => $company->id,
            'company_id' => $driver->company_id ?: $company->id,
        ]);

        return back()->with('success', "Business owner linked with driver profile {$driver->full_legal_name} ({$driver->driver_uid}) without duplicating records.");
    }

    /**
     * Upload external carrier company logo to Google Drive (used on Dynamic Invoice Arrangement #3).
     */
    public function uploadLogo(Request $request, Company $company): RedirectResponse
    {
        $request->validate([
            'logo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $meta = $this->driveService->uploadFile(
            $request->file('logo'),
            "Companies/{$company->company_uid}/Branding",
            'company_logo'
        );

        $company->update([
            'logo_file_name' => $meta['file_name'],
            'logo_google_drive_file_id' => $meta['google_drive_file_id'],
            'logo_google_drive_url' => $meta['google_drive_url'],
        ]);

        return back()->with('success', 'Company logo uploaded to Google Drive and linked for dynamic carrier invoices.');
    }
}
