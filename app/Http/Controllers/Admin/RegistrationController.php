<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\DocumentUploadRequestMail;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\DocumentUploadLink;
use App\Models\Driver;
use App\Models\DriverDocument;
use App\Models\DriverPaymentSetup;
use App\Models\DriverVehicleAssignment;
use App\Models\Vehicle;
use App\Services\DriverQualificationService;
use App\Services\GoogleDriveService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationController extends Controller
{
    public function __construct(
        private GoogleDriveService $driveService,
        private DriverQualificationService $qualificationService,
    ) {}

    public function index(): Response
    {
        $companies = Company::withCount(['drivers', 'vehicles'])
            ->with('documents:id,company_id,document_type,status')
            ->latest()
            ->take(20)
            ->get();

        $drivers = Driver::with(['company:id,company_uid,legal_name', 'currentVehicle:id,vehicle_uid,unit_number,vehicle_type'])
            ->with('documents:id,driver_id,document_type,status')
            ->latest()
            ->take(20)
            ->get();

        return Inertia::render('Admin/Registration/Index', [
            'companies' => $companies,
            'drivers' => $drivers,
            'stats' => [
                'companies' => Company::count(),
                'drivers' => Driver::count(),
                'vehicles' => Vehicle::count(),
                'pending_documents' => Company::where('registration_status', 'Pending Documents')->count()
                    + Driver::where('registration_status', 'Pending Documents')->count(),
            ],
            'googleDrive' => [
                'configured' => $this->driveService->isConfigured(),
                'folder_url' => $this->driveService->getRootFolderUrl(),
            ],
        ]);
    }

    public function checkUsdot(Request $request): JsonResponse
    {
        $usdot = trim((string) $request->query('usdot', ''));
        if ($usdot === '') {
            return response()->json(['exists' => false]);
        }

        $existing = Company::where('usdot_number', $usdot)->first(['id', 'company_uid', 'legal_name']);

        return response()->json([
            'exists' => (bool) $existing,
            'company' => $existing,
        ]);
    }

    public function businessCreate(): Response
    {
        return Inertia::render('Admin/Registration/BusinessRegistration', [
            'documentTypes' => Company::ALL_DOCUMENT_TYPES,
            'requiredDocuments' => Company::REQUIRED_DOCUMENTS,
            'endorsementOptions' => Driver::ENDORSEMENTS,
            'googleDriveConfigured' => $this->driveService->isConfigured(),
            'googleDriveFolderUrl' => $this->driveService->getRootFolderUrl(),
        ]);
    }

    public function businessStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'legal_name' => ['required', 'string', 'max:255'],
            'dba_name' => ['nullable', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => [
                'required',
                'string',
                'max:40',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $digits = preg_replace('/\D+/', '', (string) $value);
                    if (strlen($digits) !== 10) {
                        $fail('The phone number must contain exactly 10 digits.');
                    }
                },
            ],
            'address' => ['required', 'string', 'max:1000'],
            'owner_full_name' => ['required', 'string', 'max:255'],
            'usdot_number' => ['required', 'string', 'max:50', 'unique:companies,usdot_number'],
            'mc_number' => ['nullable', 'string', 'max:50'],

            // Optional document uploads
            'documents' => ['nullable', 'array'],
            'documents.*.file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'documents.*.expires_at' => ['nullable', 'date'],

            // Optional send link to owner
            'send_owner_upload_link' => ['nullable', 'boolean'],
            'owner_link_email' => ['nullable', 'email', 'max:255'],

            // Optional initial drivers
            'drivers' => ['nullable', 'array'],
            'drivers.*.full_legal_name' => ['required_with:drivers', 'string', 'max:255'],
            'drivers.*.date_of_birth' => ['required_with:drivers', 'date'],
            'drivers.*.phone' => ['required_with:drivers', 'string', 'max:40'],
            'drivers.*.email' => ['required_with:drivers', 'email', 'distinct', 'unique:drivers,email'],
            'drivers.*.address' => ['required_with:drivers', 'string', 'max:1000'],
            'drivers.*.license_number' => ['required_with:drivers', 'string', 'max:80'],
            'drivers.*.license_state' => ['required_with:drivers', 'string', 'max:20'],
            'drivers.*.license_category' => ['required_with:drivers', Rule::in(['CDL', 'Driver License'])],
            'drivers.*.license_class' => ['nullable', 'string', 'max:30'],
            'drivers.*.endorsements' => ['nullable', 'array'],
            'drivers.*.restrictions' => ['nullable', 'string', 'max:255'],
            'drivers.*.license_expires_at' => ['required_with:drivers', 'date'],
            'drivers.*.medical_card_expires_at' => ['nullable', 'date'],
            'drivers.*.setup_payment' => ['nullable', 'boolean'],
            'drivers.*.payment_method' => ['nullable', 'string', 'max:40'],
            'drivers.*.rate_amount' => ['nullable', 'numeric', 'min:0'],
            'drivers.*.payment_frequency' => ['nullable', 'string', 'max:30'],
        ], [
            'usdot_number.unique' => 'A trucking company with this USDOT Number is already registered. Please add vehicles or drivers to the existing company profile instead.',
        ]);

        $company = null;
        $generatedLinkUrl = null;

        DB::transaction(function () use ($request, $validated, &$company, &$generatedLinkUrl) {
            $company = Company::create([
                'legal_name' => $validated['legal_name'],
                'dba_name' => $validated['dba_name'] ?? null,
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'address' => $validated['address'],
                'owner_full_name' => $validated['owner_full_name'],
                'usdot_number' => trim($validated['usdot_number']),
                'mc_number' => ! empty($validated['mc_number']) ? trim($validated['mc_number']) : null,
                'registration_status' => 'Pending Documents',
                'created_by' => $request->user()?->id,
            ]);

            $missingDocTypes = [];

            foreach (array_keys(Company::ALL_DOCUMENT_TYPES) as $docType) {
                $uploadedFile = $request->file("documents.{$docType}.file");
                $expiresAt = $request->input("documents.{$docType}.expires_at") ?: null;

                if ($uploadedFile) {
                    $meta = $this->driveService->uploadFile(
                        $uploadedFile,
                        "Companies/{$company->company_uid}",
                        $docType
                    );

                    CompanyDocument::create([
                        'company_id' => $company->id,
                        'document_type' => $docType,
                        'file_name' => $meta['file_name'],
                        'file_size' => $meta['file_size'],
                        'mime_type' => $meta['mime_type'],
                        'google_drive_file_id' => $meta['google_drive_file_id'],
                        'google_drive_url' => $meta['google_drive_url'],
                        'local_path' => $meta['local_path'],
                        'uploaded_at' => now(),
                        'expires_at' => $expiresAt,
                        'status' => 'Uploaded',
                    ]);
                } else {
                    $missingDocTypes[] = $docType;
                    CompanyDocument::create([
                        'company_id' => $company->id,
                        'document_type' => $docType,
                        'expires_at' => $expiresAt,
                        'status' => 'Missing',
                    ]);
                }
            }

            $company->syncRegistrationStatus();

            // Optionally generate & email upload link to owner
            if ($request->boolean('send_owner_upload_link')) {
                $recipient = $validated['owner_link_email'] ?? $company->email;
                $link = DocumentUploadLink::create([
                    'target_type' => 'company',
                    'target_id' => $company->id,
                    'recipient_email' => $recipient,
                    'requested_documents' => $missingDocTypes ?: array_keys(Company::ALL_DOCUMENT_TYPES),
                    'message' => "Please upload your business documents for {$company->legal_name} ({$company->company_uid}).",
                    'created_by' => $request->user()?->id,
                ]);
                $generatedLinkUrl = route('public.document-upload.show', ['token' => $link->token]);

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
                    // Mail transport may be log/unconfigured; link is still saved and displayed to admin
                }
            }

            // Optionally register multiple initial drivers under this company
            if (! empty($validated['drivers'])) {
                foreach ($validated['drivers'] as $driverData) {
                    $driver = Driver::create([
                        'company_id' => $company->id,
                        'full_legal_name' => $driverData['full_legal_name'],
                        'date_of_birth' => $driverData['date_of_birth'],
                        'phone' => $driverData['phone'],
                        'email' => $driverData['email'],
                        'address' => $driverData['address'],
                        'license_number' => $driverData['license_number'],
                        'license_state' => $driverData['license_state'],
                        'license_category' => $driverData['license_category'],
                        'license_class' => $driverData['license_category'] === 'CDL'
                            ? ($driverData['license_class'] ?: 'Class A')
                            : 'Regular',
                        'endorsements' => $driverData['endorsements'] ?? [],
                        'restrictions' => $driverData['restrictions'] ?? null,
                        'license_expires_at' => $driverData['license_expires_at'],
                        'medical_card_expires_at' => $driverData['medical_card_expires_at'] ?? null,
                        'registration_status' => 'Pending Documents',
                        'status' => 'Active',
                        'created_by' => $request->user()?->id,
                    ]);

                    foreach (array_keys(Driver::ALL_DOCUMENT_TYPES) as $dType) {
                        DriverDocument::create([
                            'driver_id' => $driver->id,
                            'document_type' => $dType,
                            'status' => 'Missing',
                        ]);
                    }

                    if (! empty($driverData['setup_payment']) && ! empty($driverData['payment_method']) && isset($driverData['rate_amount'])) {
                        DriverPaymentSetup::create([
                            'driver_id' => $driver->id,
                            'payment_method' => $driverData['payment_method'],
                            'rate_amount' => $driverData['rate_amount'],
                            'payment_frequency' => $driverData['payment_frequency'] ?: 'Weekly',
                            'is_active' => true,
                        ]);
                    }
                }
            }
        });

        $flash = "Trucking business {$company->legal_name} ({$company->company_uid}) registered successfully with status: {$company->registration_status}.";

        return redirect()
            ->route('admin.companies.show', $company)
            ->with('success', $flash)
            ->with('generatedUploadLink', $generatedLinkUrl);
    }

    public function driverCreate(Request $request): Response
    {
        $companies = Company::with(['vehicles' => fn ($q) => $q->orderBy('unit_number')])
            ->orderBy('legal_name')
            ->get(['id', 'company_uid', 'legal_name', 'usdot_number', 'mc_number']);

        return Inertia::render('Admin/Registration/DriverRegistration', [
            'companies' => $companies,
            'preselectedCompanyId' => $request->integer('company_id') ?: null,
            'documentTypes' => Driver::ALL_DOCUMENT_TYPES,
            'endorsementOptions' => Driver::ENDORSEMENTS,
            'paymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'googleDriveConfigured' => $this->driveService->isConfigured(),
        ]);
    }

    public function driverStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'company_mode' => ['required', Rule::in(['existing', 'later'])],
            'company_id' => ['nullable', 'required_if:company_mode,existing', 'exists:companies,id'],
            'vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'assignment_type' => ['nullable', Rule::in(['permanent', 'temporary'])],
            'assignment_reason' => ['nullable', 'string', 'max:500'],

            'full_legal_name' => ['required', 'string', 'max:255'],
            'date_of_birth' => ['required', 'date'],
            'phone' => [
                'required',
                'string',
                'max:40',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $digits = preg_replace('/\D+/', '', (string) $value);
                    if (strlen($digits) !== 10) {
                        $fail('The phone number must contain exactly 10 digits.');
                    }
                },
            ],
            'email' => ['required', 'email', 'max:255', 'unique:drivers,email'],
            'address' => ['required', 'string', 'max:1000'],
            'license_number' => ['required', 'string', 'max:80'],
            'license_state' => ['required', 'string', 'max:20'],
            'license_category' => ['required', Rule::in(['CDL', 'Driver License'])],
            'license_class' => ['nullable', 'string', 'max:30'],
            'endorsements' => ['nullable', 'array'],
            'restrictions' => ['nullable', 'string', 'max:255'],
            'license_expires_at' => ['required', 'date'],
            'medical_card_expires_at' => ['nullable', 'date'],

            // Documents
            'documents' => ['nullable', 'array'],
            'documents.*.file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'documents.*.expires_at' => ['nullable', 'date'],

            // Send upload link to driver
            'send_driver_upload_link' => ['nullable', 'boolean'],
            'driver_link_email' => ['nullable', 'email', 'max:255'],

            // Payment setup
            'payment_mode' => ['required', Rule::in(['now', 'later'])],
            'payment_method' => ['nullable', 'required_if:payment_mode,now', Rule::in(array_keys(DriverPaymentSetup::PAYMENT_METHODS))],
            'rate_amount' => ['nullable', 'required_if:payment_mode,now', 'numeric', 'min:0'],
            'payment_frequency' => ['nullable', 'string', 'max:30'],
            'pay_agreement' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $normalizedClass = $validated['license_category'] === 'CDL'
            ? ($validated['license_class'] ?: 'Class A')
            : 'Regular';

        // Strict vehicle qualification check if assigning a vehicle right now
        $vehicle = ! empty($validated['vehicle_id']) ? Vehicle::find($validated['vehicle_id']) : null;
        if ($vehicle) {
            $check = $this->qualificationService->checkAttributes([
                'license_category' => $validated['license_category'],
                'license_class' => $normalizedClass,
                'endorsements' => $validated['endorsements'] ?? [],
                'restrictions' => $validated['restrictions'] ?? null,
                'license_expires_at' => $validated['license_expires_at'],
                'medical_card_expires_at' => $validated['medical_card_expires_at'] ?? null,
            ], $vehicle);

            if (! $check['qualified']) {
                return back()->withErrors([
                    'vehicle_id' => implode(' ', $check['errors']),
                ])->withInput();
            }
        }

        $driver = null;
        $generatedLinkUrl = null;

        DB::transaction(function () use ($request, $validated, $normalizedClass, $vehicle, &$driver, &$generatedLinkUrl) {
            $companyId = $validated['company_mode'] === 'existing' ? $validated['company_id'] : null;

            $driver = Driver::create([
                'company_id' => $companyId,
                'current_vehicle_id' => $vehicle?->id,
                'full_legal_name' => $validated['full_legal_name'],
                'date_of_birth' => $validated['date_of_birth'],
                'phone' => $validated['phone'],
                'email' => $validated['email'],
                'address' => $validated['address'],
                'license_number' => $validated['license_number'],
                'license_state' => $validated['license_state'],
                'license_category' => $validated['license_category'],
                'license_class' => $normalizedClass,
                'endorsements' => $validated['endorsements'] ?? [],
                'restrictions' => $validated['restrictions'] ?? null,
                'license_expires_at' => $validated['license_expires_at'],
                'medical_card_expires_at' => $validated['medical_card_expires_at'] ?? null,
                'registration_status' => 'Pending Documents',
                'status' => 'Active',
                'created_by' => $request->user()?->id,
            ]);

            $missingDocTypes = [];

            foreach (array_keys(Driver::ALL_DOCUMENT_TYPES) as $docType) {
                $uploadedFile = $request->file("documents.{$docType}.file");
                $expiresAt = $request->input("documents.{$docType}.expires_at") ?: null;

                if ($uploadedFile) {
                    $meta = $this->driveService->uploadFile(
                        $uploadedFile,
                        "Drivers/{$driver->driver_uid}",
                        $docType
                    );

                    DriverDocument::create([
                        'driver_id' => $driver->id,
                        'document_type' => $docType,
                        'file_name' => $meta['file_name'],
                        'file_size' => $meta['file_size'],
                        'mime_type' => $meta['mime_type'],
                        'google_drive_file_id' => $meta['google_drive_file_id'],
                        'google_drive_url' => $meta['google_drive_url'],
                        'local_path' => $meta['local_path'],
                        'uploaded_at' => now(),
                        'expires_at' => $expiresAt,
                        'status' => 'Uploaded',
                    ]);
                } else {
                    $missingDocTypes[] = $docType;
                    DriverDocument::create([
                        'driver_id' => $driver->id,
                        'document_type' => $docType,
                        'expires_at' => $expiresAt,
                        'status' => 'Missing',
                    ]);
                }
            }

            $driver->syncRegistrationStatus();

            // Payment setup (stays with driver profile)
            if ($validated['payment_mode'] === 'now') {
                $agreementMeta = null;
                if ($request->hasFile('pay_agreement')) {
                    $agreementMeta = $this->driveService->uploadFile(
                        $request->file('pay_agreement'),
                        "Drivers/{$driver->driver_uid}/Agreements",
                        'pay_agreement'
                    );
                }

                DriverPaymentSetup::create([
                    'driver_id' => $driver->id,
                    'vehicle_type' => $vehicle?->vehicle_type,
                    'payment_method' => $validated['payment_method'],
                    'rate_amount' => $validated['rate_amount'],
                    'payment_frequency' => $validated['payment_frequency'] ?: 'Weekly',
                    'effective_date' => null, // Recorded automatically when driver starts first load in WFT
                    'agreement_file_name' => $agreementMeta['file_name'] ?? null,
                    'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
                    'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
                    'agreement_local_path' => $agreementMeta['local_path'] ?? null,
                    'is_active' => true,
                ]);
            }

            // Record vehicle assignment history if assigned
            if ($vehicle) {
                DriverVehicleAssignment::create([
                    'driver_id' => $driver->id,
                    'vehicle_id' => $vehicle->id,
                    'company_id' => $companyId,
                    'assignment_type' => $validated['assignment_type'] ?? 'permanent',
                    'assigned_at' => now(),
                    'reason' => $validated['assignment_reason'] ?: 'Initial vehicle assignment during registration',
                    'payment_updated' => $validated['payment_mode'] === 'now',
                    'assigned_by' => $request->user()?->id,
                ]);
            }

            // Optional upload link for driver
            if ($request->boolean('send_driver_upload_link')) {
                $recipient = $validated['driver_link_email'] ?? $driver->email;
                $link = DocumentUploadLink::create([
                    'target_type' => 'driver',
                    'target_id' => $driver->id,
                    'recipient_email' => $recipient,
                    'requested_documents' => $missingDocTypes ?: array_keys(Driver::ALL_DOCUMENT_TYPES),
                    'message' => "Please upload your driver documents for {$driver->full_legal_name} ({$driver->driver_uid}).",
                    'created_by' => $request->user()?->id,
                ]);
                $generatedLinkUrl = route('public.document-upload.show', ['token' => $link->token]);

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
        });

        return redirect()
            ->route('admin.drivers.show', $driver)
            ->with('success', "Driver {$driver->full_legal_name} ({$driver->driver_uid}) registered successfully.")
            ->with('generatedUploadLink', $generatedLinkUrl);
    }

    public function wftCreate(): Response
    {
        return Inertia::render('Admin/Registration/ComingNext', [
            'title' => 'Register with WFT',
            'subtitle' => 'For truck owners operating under WFT’s carrier authority, or registering a WFT vehicle.',
            'type' => 'wft',
        ]);
    }

    public function dispatcherCreate(): Response
    {
        return Inertia::render('Admin/Registration/ComingNext', [
            'title' => 'Register as a Dispatcher',
            'subtitle' => 'For dispatchers managing assigned vehicles and dispatch activities.',
            'type' => 'dispatcher',
        ]);
    }
}
