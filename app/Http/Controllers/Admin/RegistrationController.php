<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\DocumentUploadRequestMail;
use App\Mail\W9RequestMail;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\CompanyExpensePreference;
use App\Models\CompanyServiceAgreement;
use App\Models\Dispatcher;
use App\Models\DispatcherAssignment;
use App\Models\DispatcherPaymentAgreement;
use App\Models\DocumentUploadLink;
use App\Models\Driver;
use App\Models\DriverDocument;
use App\Models\DriverPaymentSetup;
use App\Models\DriverVehicleAssignment;
use App\Models\RegistrationDraft;
use App\Models\RegistrationSubmission;
use App\Models\Trailer;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\W9Submission;
use App\Services\DriverQualificationService;
use App\Services\GoogleDriveService;
use App\Services\PaymentOptionsService;
use App\Services\VehicleRegistrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationController extends Controller
{
    public function __construct(
        private GoogleDriveService $driveService,
        private DriverQualificationService $qualificationService,
        private VehicleRegistrationService $vehicleService,
        private PaymentOptionsService $paymentService,
    ) {}

    public function index(Request $request): Response
    {
        $companies = Company::withCount(['drivers', 'vehicles', 'trailers'])
            ->with('documents:id,company_id,document_type,status')
            ->latest()
            ->take(30)
            ->get();

        $drivers = Driver::with(['company:id,company_uid,legal_name', 'currentVehicle:id,vehicle_uid,unit_number,vehicle_type'])
            ->with('documents:id,driver_id,document_type,status')
            ->latest()
            ->take(30)
            ->get();

        $vehicles = Vehicle::with(['company:id,company_uid,legal_name', 'trailers:id,vehicle_id,trailer_uid,ownership_type,is_external_provider', 'activeDriver:id,current_vehicle_id,full_legal_name'])
            ->latest()
            ->take(30)
            ->get();

        $dispatchers = Dispatcher::with(['company:id,company_uid,legal_name', 'activePaymentAgreement'])
            ->withCount(['activeAssignments'])
            ->latest()
            ->take(30)
            ->get();

        $drafts = RegistrationDraft::where(function ($q) use ($request) {
            $q->where('user_id', $request->user()?->id)->orWhereNull('user_id');
        })->latest('updated_at')->take(10)->get();

        $pendingReviewCount = RegistrationSubmission::whereIn('status', ['Pending Review', 'Pending Documents'])->count();

        return Inertia::render('Admin/Registration/Index', [
            'companies' => $companies,
            'drivers' => $drivers,
            'vehicles' => $vehicles,
            'dispatchers' => $dispatchers,
            'drafts' => $drafts,
            'stats' => [
                'companies' => Company::count(),
                'drivers' => Driver::count(),
                'vehicles' => Vehicle::count(),
                'trailers' => Trailer::count(),
                'dispatchers' => Dispatcher::count(),
                'pending_reviews' => $pendingReviewCount,
                'pending_documents' => Company::where('registration_status', 'Pending Documents')->count()
                    + Driver::where('registration_status', 'Pending Documents')->count(),
            ],
            'googleDrive' => [
                'configured' => $this->driveService->isConfigured(),
                'folder_url' => $this->driveService->getRootFolderUrl(),
            ],
            'flashSuccess' => session('success'),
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

    public function businessCreate(Request $request): Response
    {
        $draft = $request->integer('draft')
            ? RegistrationDraft::where('id', $request->integer('draft'))
                ->where('registration_type', 'trucking_business')
                ->first()
            : null;

        return Inertia::render('Admin/Registration/BusinessRegistration', [
            'documentTypes' => Company::ALL_DOCUMENT_TYPES,
            'requiredDocuments' => Company::REQUIRED_DOCUMENTS,
            'endorsementOptions' => Driver::ENDORSEMENTS,
            'vehicleTypes' => Vehicle::VEHICLE_TYPES,
            'truckOwnershipTypes' => Vehicle::OWNERSHIP_TYPES,
            'trailerOwnershipTypes' => Trailer::OWNERSHIP_TYPES,
            'vehicleStatuses' => Vehicle::STATUSES,
            'expenseTypes' => CompanyExpensePreference::EXPENSE_TYPES,
            'paymentMethods' => CompanyServiceAgreement::PAYMENT_METHODS,
            'additionalServices' => CompanyServiceAgreement::ADDITIONAL_SERVICES,
            'driverPaymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'dispatcherPaymentMethods' => DispatcherPaymentAgreement::PAYMENT_METHODS,
            'existingDispatchers' => Dispatcher::orderBy('full_legal_name')
                ->get(['id', 'dispatcher_uid', 'full_legal_name', 'email', 'status']),
            'googleDriveConfigured' => $this->driveService->isConfigured(),
            'googleDriveFolderUrl' => $this->driveService->getRootFolderUrl(),
            'draft' => $draft,
        ]);
    }

    public function businessStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'draft_id' => ['nullable', 'integer'],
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

            // Step 2: Business Documents & Digital W-9
            'documents' => ['nullable', 'array'],
            'documents.*.file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'documents.*.expires_at' => ['nullable', 'date'],
            'send_owner_upload_link' => ['nullable', 'boolean'],
            'owner_link_email' => ['nullable', 'email', 'max:255'],
            'send_w9_email' => ['nullable', 'boolean'],
            'w9_recipient_email' => ['nullable', 'email', 'max:255'],
            'w9_data' => ['nullable', 'array'],

            // Step 3: Vehicles & Optional Trailers
            'vehicles' => ['nullable', 'array'],
            'vehicles.*.unit_number' => ['nullable', 'string', 'max:50'],
            'vehicles.*.vehicle_type' => ['required_with:vehicles', Rule::in(Vehicle::VEHICLE_TYPES)],
            'vehicles.*.year' => ['required_with:vehicles', 'integer', 'min:1980', 'max:2035'],
            'vehicles.*.make' => ['required_with:vehicles', 'string', 'max:80'],
            'vehicles.*.model' => ['required_with:vehicles', 'string', 'max:80'],
            'vehicles.*.vin' => ['required_with:vehicles', 'string', 'max:50', 'distinct', 'unique:vehicles,vin'],
            'vehicles.*.license_plate' => ['required_with:vehicles', 'string', 'max:40'],
            'vehicles.*.registration_state' => ['required_with:vehicles', 'string', 'max:20'],
            'vehicles.*.status' => ['nullable', Rule::in(Vehicle::STATUSES)],
            'vehicles.*.ownership_type' => ['required_with:vehicles', Rule::in(Vehicle::OWNERSHIP_TYPES)],
            'vehicles.*.financial' => ['nullable', 'array'],
            'vehicles.*.has_trailer' => ['nullable', 'boolean'],
            'vehicles.*.trailer' => ['nullable', 'array'],

            // Step 4: Initial Drivers
            'drivers' => ['nullable', 'array'],
            'drivers.*.is_business_owner' => ['nullable', 'boolean'],
            'drivers.*.assigned_vehicle_index' => ['nullable'],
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
            'drivers.*.effective_date' => ['nullable', 'date'],
            'drivers.*.pay_agreement' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],

            // Step 5: Payment Options
            'payment_options' => ['nullable', 'array'],
            'payment_options.agreement_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],
            'payment_options.dispatcher_agreement_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],
        ], [
            'usdot_number.unique' => 'A trucking company with this USDOT Number is already registered. Please add vehicles or drivers to the existing company profile instead.',
            'vehicles.*.vin.unique' => 'A vehicle with this VIN is already registered in the system.',
        ]);

        // Pre-validate CDL qualifications if drivers are assigned to newly added vehicles
        $vehiclesInput = $validated['vehicles'] ?? [];
        $driversInput = $validated['drivers'] ?? [];
        foreach ($driversInput as $idx => $drv) {
            $vehIdx = $drv['assigned_vehicle_index'] ?? null;
            if ($vehIdx !== null && $vehIdx !== '' && isset($vehiclesInput[(int) $vehIdx])) {
                $vehData = $vehiclesInput[(int) $vehIdx];
                $tempVehicle = new Vehicle([
                    'vehicle_type' => $vehData['vehicle_type'],
                    'requires_cdl' => $vehData['vehicle_type'] === 'Semi Truck',
                    'required_license_class' => $vehData['vehicle_type'] === 'Semi Truck' ? 'Class A' : null,
                ]);
                $normClass = $drv['license_category'] === 'CDL' ? ($drv['license_class'] ?: 'Class A') : 'Regular';
                $check = $this->qualificationService->checkAttributes([
                    'license_category' => $drv['license_category'],
                    'license_class' => $normClass,
                    'endorsements' => $drv['endorsements'] ?? [],
                    'restrictions' => $drv['restrictions'] ?? null,
                    'license_expires_at' => $drv['license_expires_at'],
                    'medical_card_expires_at' => $drv['medical_card_expires_at'] ?? null,
                ], $tempVehicle);

                if (! $check['qualified']) {
                    return back()->withErrors([
                        "drivers.{$idx}.assigned_vehicle_index" => "Driver #{$idx}: ".implode(' ', $check['errors']),
                    ])->withInput();
                }
            }
        }

        $company = null;
        $generatedLinkUrl = null;
        $generatedW9LinkUrl = null;
        $submission = null;

        DB::transaction(function () use ($request, $validated, &$company, &$generatedLinkUrl, &$generatedW9LinkUrl, &$submission) {
            $userId = $request->user()?->id;

            // 1. Create unique Company profile
            $company = Company::create([
                'legal_name' => $validated['legal_name'],
                'dba_name' => $validated['dba_name'] ?? null,
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'address' => $validated['address'],
                'owner_full_name' => $validated['owner_full_name'],
                'usdot_number' => trim($validated['usdot_number']),
                'mc_number' => ! empty($validated['mc_number']) ? trim($validated['mc_number']) : null,
                'registration_type' => 'trucking_business',
                'registration_status' => 'Pending Documents',
                'created_by' => $userId,
            ]);

            // 2. Business Documents (Google Drive storage + SQL link)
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

            // 2b. Digital Form W-9 (filled inline during Step 2 OR emailed to owner to fill & sign!)
            $w9Input = $request->input('w9_data');
            $wft = Company::findOrCreateWftCompany($userId);
            $defaultRequester = trim("{$wft->legal_name}\n{$wft->address}\n{$wft->phone}");

            if (is_array($w9Input) && ! empty($w9Input['line1_name']) && ! empty($w9Input['tax_classification'])) {
                $tinType = ($w9Input['tin_type'] ?? 'ein') === 'ssn' ? 'ssn' : 'ein';
                W9Submission::create([
                    'company_id' => $company->id,
                    'recipient_email' => $company->email,
                    'line1_name' => $w9Input['line1_name'],
                    'line2_business_name' => ($w9Input['line2_business_name'] ?? null) ?: null,
                    'tax_classification' => $w9Input['tax_classification'],
                    'llc_tax_code' => $w9Input['tax_classification'] === 'llc' ? strtoupper((string) ($w9Input['llc_tax_code'] ?? '')) : null,
                    'other_tax_description' => $w9Input['tax_classification'] === 'other' ? (($w9Input['other_tax_description'] ?? null) ?: null) : null,
                    'has_foreign_partners' => ! empty($w9Input['has_foreign_partners']),
                    'exempt_payee_code' => ($w9Input['exempt_payee_code'] ?? null) ?: null,
                    'fatca_exemption_code' => ($w9Input['fatca_exemption_code'] ?? null) ?: null,
                    'address_line' => ($w9Input['address_line'] ?? null) ?: $company->address,
                    'city_state_zip' => ($w9Input['city_state_zip'] ?? null) ?: '',
                    'requester_name_address' => ($w9Input['requester_name_address'] ?? null) ?: $defaultRequester,
                    'account_numbers' => ($w9Input['account_numbers'] ?? null) ?: null,
                    'tin_type' => $tinType,
                    'ssn_digits' => $tinType === 'ssn' ? preg_replace('/\D+/', '', (string) ($w9Input['ssn_digits'] ?? '')) : null,
                    'ein_digits' => $tinType === 'ein' ? preg_replace('/\D+/', '', (string) ($w9Input['ein_digits'] ?? '')) : null,
                    'signature_type' => ($w9Input['signature_type'] ?? 'draw') === 'type' ? 'type' : 'draw',
                    'signature_data' => ($w9Input['signature_data'] ?? null) ?: null,
                    'signature_typed_name' => ($w9Input['signature_typed_name'] ?? null) ?: null,
                    'signed_date' => ($w9Input['signed_date'] ?? null) ?: now()->toDateString(),
                    'signer_ip' => $request->ip(),
                    'submitted_at' => now(),
                    'status' => 'Submitted',
                    'created_by' => $userId,
                ]);

                CompanyDocument::updateOrCreate(
                    ['company_id' => $company->id, 'document_type' => 'w9_form'],
                    [
                        'file_name' => "Digital_W9_{$company->company_uid} (Pending Admin Review)",
                        'uploaded_at' => now(),
                        'status' => 'Pending Review',
                        'admin_notes' => 'Digital Form W-9 filled & signed during registration — awaiting Admin review & A4 PDF approval.',
                    ]
                );
                $missingDocTypes = array_values(array_diff($missingDocTypes, ['w9_form']));
            } elseif ($request->boolean('send_w9_email')) {
                $w9Recipient = ($validated['w9_recipient_email'] ?? null) ?: $company->email;
                $w9 = W9Submission::create([
                    'company_id' => $company->id,
                    'recipient_email' => strtolower(trim($w9Recipient)),
                    'line1_name' => $company->legal_name,
                    'line2_business_name' => $company->dba_name,
                    'address_line' => $company->address,
                    'requester_name_address' => $defaultRequester,
                    'tin_type' => 'ein',
                    'status' => 'Sent',
                    'created_by' => $userId,
                ]);
                $generatedW9LinkUrl = route('public.w9.show', ['token' => $w9->token]);

                try {
                    Mail::to($w9->recipient_email)->send(new W9RequestMail(
                        company: $company,
                        w9: $w9,
                        signUrl: $generatedW9LinkUrl,
                    ));
                } catch (\Throwable) {
                    // Link is still saved and presented to admin
                }
            }

            $company->syncRegistrationStatus();

            if ($request->boolean('send_owner_upload_link')) {
                $recipient = $validated['owner_link_email'] ?? $company->email;
                $link = DocumentUploadLink::create([
                    'target_type' => 'company',
                    'target_id' => $company->id,
                    'recipient_email' => $recipient,
                    'requested_documents' => $missingDocTypes ?: array_keys(Company::ALL_DOCUMENT_TYPES),
                    'message' => "Please upload your business documents for {$company->legal_name} ({$company->company_uid}).",
                    'created_by' => $userId,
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
                    // Link is still saved and presented to admin
                }
            }

            // 3. Step 3: Vehicles & Separate Trailer Records (independent ownership + separate financial tables)
            $createdVehicles = [];
            $createdTrailers = [];
            foreach ($request->input('vehicles', []) as $vIdx => $vehData) {
                $result = $this->vehicleService->createVehicleWithOptionalTrailer(
                    data: $vehData,
                    companyId: $company->id,
                    createdBy: $userId,
                    ownershipScope: 'customer_owned',
                    underWftAuthority: false,
                    registrationStatus: $company->registration_status,
                );
                $createdVehicles[$vIdx] = $result['vehicle'];
                if ($result['trailer']) {
                    $createdTrailers[$vIdx] = $result['trailer'];
                }
            }

            // 4. Step 4: Initial Drivers (with Owner-as-Driver profile linking & optional vehicle assignment)
            $createdDrivers = [];
            $hasDriverPayment = false;
            foreach ($validated['drivers'] ?? [] as $dIdx => $driverData) {
                $assignedVehicle = null;
                $vehIdx = $driverData['assigned_vehicle_index'] ?? null;
                if ($vehIdx !== null && $vehIdx !== '' && isset($createdVehicles[(int) $vehIdx])) {
                    $assignedVehicle = $createdVehicles[(int) $vehIdx];
                }

                $isBusinessOwner = filter_var($driverData['is_business_owner'] ?? false, FILTER_VALIDATE_BOOLEAN);

                $driver = Driver::create([
                    'company_id' => $company->id,
                    'current_vehicle_id' => $assignedVehicle?->id,
                    'is_business_owner' => $isBusinessOwner,
                    'owner_company_id' => $isBusinessOwner ? $company->id : null,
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
                    'created_by' => $userId,
                ]);

                $createdDrivers[$dIdx] = $driver;

                foreach (array_keys(Driver::ALL_DOCUMENT_TYPES) as $dType) {
                    DriverDocument::create([
                        'driver_id' => $driver->id,
                        'document_type' => $dType,
                        'status' => 'Missing',
                    ]);
                }

                if ($assignedVehicle) {
                    DriverVehicleAssignment::create([
                        'driver_id' => $driver->id,
                        'vehicle_id' => $assignedVehicle->id,
                        'company_id' => $company->id,
                        'assignment_type' => 'permanent',
                        'assigned_at' => now(),
                        'reason' => 'Initial vehicle assignment during business registration',
                        'payment_updated' => ! empty($driverData['setup_payment']),
                        'assigned_by' => $userId,
                    ]);
                }

                // Driver Payment Setup (strictly separate from company fees & dispatcher pay!)
                $setupPayment = filter_var($driverData['setup_payment'] ?? false, FILTER_VALIDATE_BOOLEAN);
                if ($setupPayment && ! empty($driverData['payment_method']) && isset($driverData['rate_amount']) && $driverData['rate_amount'] !== '') {
                    $hasDriverPayment = true;
                    $payAgreementMeta = null;
                    if ($request->hasFile("drivers.{$dIdx}.pay_agreement")) {
                        $payAgreementMeta = $this->driveService->uploadFile(
                            $request->file("drivers.{$dIdx}.pay_agreement"),
                            "Drivers/{$driver->driver_uid}/Agreements",
                            'pay_agreement'
                        );
                    }

                    DriverPaymentSetup::create([
                        'driver_id' => $driver->id,
                        'vehicle_id' => $assignedVehicle?->id,
                        'vehicle_type' => $assignedVehicle?->vehicle_type,
                        'payment_method' => $driverData['payment_method'],
                        'rate_amount' => (float) $driverData['rate_amount'],
                        'payment_frequency' => $driverData['payment_frequency'] ?: 'Weekly',
                        'effective_date' => ! empty($driverData['effective_date']) ? $driverData['effective_date'] : null,
                        'effective_on_first_load' => empty($driverData['effective_date']),
                        'agreement_file_name' => $payAgreementMeta['file_name'] ?? null,
                        'agreement_google_drive_file_id' => $payAgreementMeta['google_drive_file_id'] ?? null,
                        'agreement_google_drive_url' => $payAgreementMeta['google_drive_url'] ?? null,
                        'is_active' => true,
                    ]);
                }
            }

            // 5. Step 5: Payment Options (Service Fees, Fleet Mgmt, Expense Mgmt, Additional Services, Billing, Dispatcher)
            $paymentOptionsInput = $request->input('payment_options', []);
            $hasCompanyPayment = $this->paymentService->persistPaymentOptions(
                request: $request,
                paymentData: is_array($paymentOptionsInput) ? $paymentOptionsInput : [],
                companyId: $company->id,
                primaryVehicleId: $createdVehicles[0]->id ?? null,
                createdVehicles: $createdVehicles,
                createdTrailers: $createdTrailers,
                driveSubFolder: "Companies/{$company->company_uid}",
                userId: $userId,
            );

            // 6. Send to Admin Review Queue
            $requiredMissing = count(array_intersect(Company::REQUIRED_DOCUMENTS, $missingDocTypes)) > 0;
            $submission = RegistrationSubmission::create([
                'registration_type' => 'trucking_business',
                'applicant_name' => $company->legal_name,
                'company_id' => $company->id,
                'vehicle_id' => $createdVehicles[0]->id ?? null,
                'driver_id' => $createdDrivers[0]->id ?? null,
                'documents_status' => $requiredMissing ? 'Documents Pending' : 'Documents Complete',
                'payment_status' => ($hasCompanyPayment || $hasDriverPayment) ? 'Payment Set' : 'Skipped',
                'status' => $company->registration_status,
                'summary_snapshot' => [
                    'vehicles_count' => count($createdVehicles),
                    'trailers_count' => count($createdTrailers),
                    'drivers_count' => count($createdDrivers),
                ],
                'submitted_by' => $userId,
            ]);

            // Remove resumed draft if present
            if (! empty($validated['draft_id'])) {
                RegistrationDraft::where('id', $validated['draft_id'])->delete();
            }
        });

        $flash = "Trucking business {$company->legal_name} ({$company->company_uid}) submitted ({$submission->submission_uid}) with status: {$company->registration_status}. Sent to Admin Review.";

        return redirect()
            ->route('admin.companies.show', $company)
            ->with('success', $flash)
            ->with('generatedUploadLink', $generatedLinkUrl)
            ->with('generatedW9Link', $generatedW9LinkUrl);
    }

    public function driverCreate(Request $request): Response
    {
        $companies = Company::with(['vehicles' => fn ($q) => $q->orderBy('unit_number')])
            ->orderBy('legal_name')
            ->get(['id', 'company_uid', 'legal_name', 'usdot_number', 'mc_number']);

        $draft = $request->integer('draft')
            ? RegistrationDraft::where('id', $request->integer('draft'))
                ->where('registration_type', 'driver')
                ->first()
            : null;

        return Inertia::render('Admin/Registration/DriverRegistration', [
            'companies' => $companies,
            'preselectedCompanyId' => $request->integer('company_id') ?: null,
            'documentTypes' => Driver::ALL_DOCUMENT_TYPES,
            'endorsementOptions' => Driver::ENDORSEMENTS,
            'paymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'googleDriveConfigured' => $this->driveService->isConfigured(),
            'draft' => $draft,
        ]);
    }

    public function driverStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'draft_id' => ['nullable', 'integer'],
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

            'documents' => ['nullable', 'array'],
            'documents.*.file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'documents.*.expires_at' => ['nullable', 'date'],

            'send_driver_upload_link' => ['nullable', 'boolean'],
            'driver_link_email' => ['nullable', 'email', 'max:255'],

            'payment_mode' => ['required', Rule::in(['now', 'later'])],
            'payment_method' => ['nullable', 'required_if:payment_mode,now', Rule::in(array_keys(DriverPaymentSetup::PAYMENT_METHODS))],
            'rate_amount' => ['nullable', 'required_if:payment_mode,now', 'numeric', 'min:0'],
            'payment_frequency' => ['nullable', 'string', 'max:30'],
            'pay_agreement' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $normalizedClass = $validated['license_category'] === 'CDL'
            ? ($validated['license_class'] ?: 'Class A')
            : 'Regular';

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
            $userId = $request->user()?->id;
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
                'created_by' => $userId,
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
                    'vehicle_id' => $vehicle?->id,
                    'vehicle_type' => $vehicle?->vehicle_type,
                    'payment_method' => $validated['payment_method'],
                    'rate_amount' => $validated['rate_amount'],
                    'payment_frequency' => $validated['payment_frequency'] ?: 'Weekly',
                    'effective_date' => null,
                    'effective_on_first_load' => true,
                    'agreement_file_name' => $agreementMeta['file_name'] ?? null,
                    'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
                    'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
                    'agreement_local_path' => $agreementMeta['local_path'] ?? null,
                    'is_active' => true,
                ]);
            }

            if ($vehicle) {
                DriverVehicleAssignment::create([
                    'driver_id' => $driver->id,
                    'vehicle_id' => $vehicle->id,
                    'company_id' => $companyId,
                    'assignment_type' => $validated['assignment_type'] ?? 'permanent',
                    'assigned_at' => now(),
                    'reason' => $validated['assignment_reason'] ?: 'Initial vehicle assignment during registration',
                    'payment_updated' => $validated['payment_mode'] === 'now',
                    'assigned_by' => $userId,
                ]);
            }

            if ($request->boolean('send_driver_upload_link')) {
                $recipient = $validated['driver_link_email'] ?? $driver->email;
                $link = DocumentUploadLink::create([
                    'target_type' => 'driver',
                    'target_id' => $driver->id,
                    'recipient_email' => $recipient,
                    'requested_documents' => $missingDocTypes ?: array_keys(Driver::ALL_DOCUMENT_TYPES),
                    'message' => "Please upload your driver documents for {$driver->full_legal_name} ({$driver->driver_uid}).",
                    'created_by' => $userId,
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

            // Send to Admin Review Queue
            RegistrationSubmission::create([
                'registration_type' => 'driver',
                'applicant_name' => $driver->full_legal_name,
                'company_id' => $companyId,
                'driver_id' => $driver->id,
                'vehicle_id' => $vehicle?->id,
                'documents_status' => $driver->registration_status === 'Pending Documents' ? 'Documents Pending' : 'Documents Complete',
                'payment_status' => $validated['payment_mode'] === 'now' ? 'Payment Set' : 'Skipped',
                'status' => $driver->registration_status,
                'submitted_by' => $userId,
            ]);

            if (! empty($validated['draft_id'])) {
                RegistrationDraft::where('id', $validated['draft_id'])->delete();
            }
        });

        return redirect()
            ->route('admin.drivers.show', $driver)
            ->with('success', "Driver {$driver->full_legal_name} ({$driver->driver_uid}) registered and sent to Admin Review.")
            ->with('generatedUploadLink', $generatedLinkUrl);
    }

    /**
     * 3. Register with WFT (My Own Vehicle | WFT Vehicle + Driver | WFT Vehicle Only)
     */
    public function wftCreate(Request $request): Response
    {
        $wftCompany = Company::findOrCreateWftCompany($request->user()?->id);

        $draft = $request->integer('draft')
            ? RegistrationDraft::where('id', $request->integer('draft'))
                ->where('registration_type', 'wft')
                ->first()
            : null;

        return Inertia::render('Admin/Registration/WftRegistration', [
            'wftCompany' => $wftCompany->only(['id', 'company_uid', 'legal_name', 'usdot_number', 'mc_number', 'email', 'phone']),
            'vehicleTypes' => Vehicle::VEHICLE_TYPES,
            'truckOwnershipTypes' => Vehicle::OWNERSHIP_TYPES,
            'trailerOwnershipTypes' => Trailer::OWNERSHIP_TYPES,
            'vehicleStatuses' => Vehicle::STATUSES,
            'documentTypes' => Driver::ALL_DOCUMENT_TYPES,
            'endorsementOptions' => Driver::ENDORSEMENTS,
            'driverPaymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'dispatcherPaymentMethods' => DispatcherPaymentAgreement::PAYMENT_METHODS,
            'expenseTypes' => CompanyExpensePreference::EXPENSE_TYPES,
            'paymentMethods' => CompanyServiceAgreement::PAYMENT_METHODS,
            'additionalServices' => CompanyServiceAgreement::ADDITIONAL_SERVICES,
            'existingDispatchers' => Dispatcher::orderBy('full_legal_name')
                ->get(['id', 'dispatcher_uid', 'full_legal_name', 'email', 'status']),
            'googleDriveConfigured' => $this->driveService->isConfigured(),
            'draft' => $draft,
        ]);
    }

    public function wftStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'draft_id' => ['nullable', 'integer'],
            'wft_mode' => ['required', Rule::in(['my_own_vehicle', 'wft_vehicle_driver', 'wft_vehicle_only'])],

            // Vehicles (1 or more)
            'vehicles' => ['required', 'array', 'min:1'],
            'vehicles.*.unit_number' => ['nullable', 'string', 'max:50'],
            'vehicles.*.vehicle_type' => ['required', Rule::in(Vehicle::VEHICLE_TYPES)],
            'vehicles.*.year' => ['required', 'integer', 'min:1980', 'max:2035'],
            'vehicles.*.make' => ['required', 'string', 'max:80'],
            'vehicles.*.model' => ['required', 'string', 'max:80'],
            'vehicles.*.vin' => ['required', 'string', 'max:50', 'distinct', 'unique:vehicles,vin'],
            'vehicles.*.license_plate' => ['required', 'string', 'max:40'],
            'vehicles.*.registration_state' => ['required', 'string', 'max:20'],
            'vehicles.*.status' => ['nullable', Rule::in(Vehicle::STATUSES)],
            'vehicles.*.ownership_type' => ['required', Rule::in(Vehicle::OWNERSHIP_TYPES)],
            'vehicles.*.financial' => ['nullable', 'array'],
            'vehicles.*.has_trailer' => ['nullable', 'boolean'],
            'vehicles.*.trailer' => ['nullable', 'array'],

            // Driver (required for my_own_vehicle & wft_vehicle_driver; omitted for wft_vehicle_only)
            'driver' => ['nullable', 'array'],
            'driver.full_legal_name' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'string', 'max:255'],
            'driver.date_of_birth' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'date'],
            'driver.phone' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'string', 'max:40'],
            'driver.email' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'email', 'max:255', 'unique:drivers,email'],
            'driver.address' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'string', 'max:1000'],
            'driver.license_number' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'string', 'max:80'],
            'driver.license_state' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'string', 'max:20'],
            'driver.license_category' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', Rule::in(['CDL', 'Driver License'])],
            'driver.license_class' => ['nullable', 'string', 'max:30'],
            'driver.endorsements' => ['nullable', 'array'],
            'driver.restrictions' => ['nullable', 'string', 'max:255'],
            'driver.license_expires_at' => ['required_unless:wft_mode,wft_vehicle_only', 'nullable', 'date'],
            'driver.medical_card_expires_at' => ['nullable', 'date'],
            'driver.send_upload_link' => ['nullable', 'boolean'],
            'driver.link_email' => ['nullable', 'email', 'max:255'],

            // Driver documents
            'driver_documents' => ['nullable', 'array'],
            'driver_documents.*.file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'driver_documents.*.expires_at' => ['nullable', 'date'],

            // Driver payment (optional / skippable)
            'driver_payment' => ['nullable', 'array'],
            'driver_payment.mode' => ['nullable', Rule::in(['now', 'later'])],
            'driver_payment.payment_method' => ['nullable', Rule::in(array_keys(DriverPaymentSetup::PAYMENT_METHODS))],
            'driver_payment.rate_amount' => ['nullable', 'numeric', 'min:0'],
            'driver_payment.payment_frequency' => ['nullable', 'string', 'max:30'],
            'driver_payment.pay_agreement' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],

            // WFT Payments & Agreements
            'payment_options' => ['nullable', 'array'],
            'payment_options.agreement_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],
            'payment_options.dispatcher_agreement_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],
        ], [
            'vehicles.*.vin.unique' => 'A vehicle with this VIN is already registered.',
            'driver.email.unique' => 'A driver with this email is already registered.',
        ]);

        $wftMode = $validated['wft_mode'];
        $hasDriver = $wftMode !== 'wft_vehicle_only';

        // Strict CDL qualification check against primary vehicle
        if ($hasDriver && ! empty($validated['driver'])) {
            $primaryVehData = $validated['vehicles'][0];
            $tempVehicle = new Vehicle([
                'vehicle_type' => $primaryVehData['vehicle_type'],
                'requires_cdl' => $primaryVehData['vehicle_type'] === 'Semi Truck',
                'required_license_class' => $primaryVehData['vehicle_type'] === 'Semi Truck' ? 'Class A' : null,
            ]);
            $drv = $validated['driver'];
            $normClass = $drv['license_category'] === 'CDL' ? ($drv['license_class'] ?: 'Class A') : 'Regular';
            $check = $this->qualificationService->checkAttributes([
                'license_category' => $drv['license_category'],
                'license_class' => $normClass,
                'endorsements' => $drv['endorsements'] ?? [],
                'restrictions' => $drv['restrictions'] ?? null,
                'license_expires_at' => $drv['license_expires_at'],
                'medical_card_expires_at' => $drv['medical_card_expires_at'] ?? null,
            ], $tempVehicle);

            if (! $check['qualified']) {
                return back()->withErrors([
                    'driver.license_category' => implode(' ', $check['errors']),
                ])->withInput();
            }
        }

        $primaryVehicle = null;
        $driver = null;
        $generatedLinkUrl = null;
        $submission = null;

        DB::transaction(function () use ($request, $validated, $wftMode, $hasDriver, &$primaryVehicle, &$driver, &$generatedLinkUrl, &$submission) {
            $userId = $request->user()?->id;
            $wftCompany = Company::findOrCreateWftCompany($userId);

            $isWftOwned = $wftMode !== 'my_own_vehicle';
            $ownershipScope = $isWftOwned ? 'wft_owned' : 'customer_owned';

            $createdVehicles = [];
            $createdTrailers = [];

            foreach ($request->input('vehicles', []) as $vIdx => $vehData) {
                $res = $this->vehicleService->createVehicleWithOptionalTrailer(
                    data: $vehData,
                    companyId: $wftCompany->id,
                    createdBy: $userId,
                    ownershipScope: $ownershipScope,
                    underWftAuthority: true,
                    registrationStatus: 'Pending Review',
                );
                $createdVehicles[$vIdx] = $res['vehicle'];
                if ($res['trailer']) {
                    $createdTrailers[$vIdx] = $res['trailer'];
                }
            }

            $primaryVehicle = $createdVehicles[0];
            $hasDriverPayment = false;

            if ($hasDriver && ! empty($validated['driver'])) {
                $drv = $validated['driver'];
                $normClass = $drv['license_category'] === 'CDL' ? ($drv['license_class'] ?: 'Class A') : 'Regular';

                $driver = Driver::create([
                    'company_id' => $wftCompany->id,
                    'current_vehicle_id' => $primaryVehicle->id,
                    'is_owner_operator' => $wftMode === 'my_own_vehicle',
                    'full_legal_name' => $drv['full_legal_name'],
                    'date_of_birth' => $drv['date_of_birth'],
                    'phone' => $drv['phone'],
                    'email' => $drv['email'],
                    'address' => $drv['address'],
                    'license_number' => $drv['license_number'],
                    'license_state' => $drv['license_state'],
                    'license_category' => $drv['license_category'],
                    'license_class' => $normClass,
                    'endorsements' => $drv['endorsements'] ?? [],
                    'restrictions' => $drv['restrictions'] ?? null,
                    'license_expires_at' => $drv['license_expires_at'],
                    'medical_card_expires_at' => $drv['medical_card_expires_at'] ?? null,
                    'registration_status' => 'Pending Documents',
                    'status' => 'Active',
                    'created_by' => $userId,
                ]);

                $missingDocTypes = [];
                foreach (array_keys(Driver::ALL_DOCUMENT_TYPES) as $docType) {
                    $uploadedFile = $request->file("driver_documents.{$docType}.file");
                    $expiresAt = $request->input("driver_documents.{$docType}.expires_at") ?: null;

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

                // Assign primary vehicle with history
                DriverVehicleAssignment::create([
                    'driver_id' => $driver->id,
                    'vehicle_id' => $primaryVehicle->id,
                    'company_id' => $wftCompany->id,
                    'assignment_type' => 'permanent',
                    'assigned_at' => now(),
                    'reason' => $wftMode === 'my_own_vehicle'
                        ? 'Owner-operator operating under WFT carrier authority'
                        : 'Assigned to WFT fleet vehicle during WFT registration',
                    'payment_updated' => ($validated['driver_payment']['mode'] ?? 'later') === 'now',
                    'assigned_by' => $userId,
                ]);

                // Driver Payment Setup (strictly separate from WFT service fees!)
                $dp = $validated['driver_payment'] ?? [];
                if (($dp['mode'] ?? 'later') === 'now' && ! empty($dp['payment_method']) && isset($dp['rate_amount']) && $dp['rate_amount'] !== '') {
                    $hasDriverPayment = true;
                    $payMeta = null;
                    if ($request->hasFile('driver_payment.pay_agreement')) {
                        $payMeta = $this->driveService->uploadFile(
                            $request->file('driver_payment.pay_agreement'),
                            "Drivers/{$driver->driver_uid}/Agreements",
                            'pay_agreement'
                        );
                    }

                    DriverPaymentSetup::create([
                        'driver_id' => $driver->id,
                        'vehicle_id' => $primaryVehicle->id,
                        'vehicle_type' => $primaryVehicle->vehicle_type,
                        'payment_method' => $dp['payment_method'],
                        'rate_amount' => (float) $dp['rate_amount'],
                        'payment_frequency' => $dp['payment_frequency'] ?: 'Weekly',
                        'effective_date' => null,
                        'effective_on_first_load' => true,
                        'agreement_file_name' => $payMeta['file_name'] ?? null,
                        'agreement_google_drive_file_id' => $payMeta['google_drive_file_id'] ?? null,
                        'agreement_google_drive_url' => $payMeta['google_drive_url'] ?? null,
                        'is_active' => true,
                    ]);
                }

                if (! empty($drv['send_upload_link'])) {
                    $recipient = $drv['link_email'] ?? $driver->email;
                    $link = DocumentUploadLink::create([
                        'target_type' => 'driver',
                        'target_id' => $driver->id,
                        'recipient_email' => $recipient,
                        'requested_documents' => $missingDocTypes ?: array_keys(Driver::ALL_DOCUMENT_TYPES),
                        'message' => "Please upload your driver documents for WFT registration ({$driver->driver_uid}).",
                        'created_by' => $userId,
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
            }

            // WFT Service Fees, Fleet Management, Expense Management, Billing Methods & Agreement
            $paymentOptionsInput = $request->input('payment_options', []);
            if (! is_array($paymentOptionsInput)) {
                $paymentOptionsInput = [];
            }

            // Rule: WFT-owned vehicles require full expense tracking by default if none explicitly chosen
            if ($isWftOwned && empty($paymentOptionsInput['expenses'])) {
                $defaultExpenses = [];
                foreach (array_keys(CompanyExpensePreference::EXPENSE_TYPES) as $expKey) {
                    $defaultExpenses[$expKey] = [
                        'enabled' => true,
                        'payment_frequency' => 'Weekly',
                        'due_date_mode' => 'first_load',
                    ];
                }
                $paymentOptionsInput['expenses'] = $defaultExpenses;
            }

            $hasWftPayment = $this->paymentService->persistPaymentOptions(
                request: $request,
                paymentData: $paymentOptionsInput,
                companyId: $wftCompany->id,
                primaryVehicleId: $primaryVehicle->id,
                createdVehicles: $createdVehicles,
                createdTrailers: $createdTrailers,
                driveSubFolder: "WFT/{$primaryVehicle->vehicle_uid}",
                userId: $userId,
            );

            // Create unified Admin Review Submission
            $submissionType = match ($wftMode) {
                'my_own_vehicle' => 'wft_own_vehicle',
                'wft_vehicle_driver' => 'wft_vehicle_driver',
                'wft_vehicle_only' => 'wft_vehicle_only',
            };

            $applicantName = $driver
                ? $driver->full_legal_name
                : ($primaryVehicle->unit_number ?: "{$primaryVehicle->year} {$primaryVehicle->make} {$primaryVehicle->model} ({$primaryVehicle->vehicle_uid})");

            $docsStatus = ! $hasDriver
                ? 'Vehicle Complete'
                : ($driver->registration_status === 'Pending Documents' ? 'Documents Pending' : 'Documents Complete');

            $overallStatus = ! $hasDriver
                ? 'Pending Review'
                : $driver->registration_status;

            $submission = RegistrationSubmission::create([
                'registration_type' => $submissionType,
                'applicant_name' => $applicantName,
                'company_id' => $wftCompany->id,
                'vehicle_id' => $primaryVehicle->id,
                'driver_id' => $driver?->id,
                'documents_status' => $docsStatus,
                'payment_status' => ($hasWftPayment || $hasDriverPayment) ? 'Payment Set' : ($wftMode === 'wft_vehicle_only' ? 'N/A' : 'Skipped'),
                'status' => $overallStatus,
                'summary_snapshot' => [
                    'wft_mode' => $wftMode,
                    'ownership_scope' => $ownershipScope,
                    'vehicles_count' => count($createdVehicles),
                    'trailers_count' => count($createdTrailers),
                ],
                'submitted_by' => $userId,
            ]);

            if (! empty($validated['draft_id'])) {
                RegistrationDraft::where('id', $validated['draft_id'])->delete();
            }
        });

        $flash = "WFT registration ({$submission->submission_uid}) submitted with status: {$submission->status}. Sent to Admin Review.";

        if ($driver) {
            return redirect()
                ->route('admin.drivers.show', $driver)
                ->with('success', $flash)
                ->with('generatedUploadLink', $generatedLinkUrl);
        }

        return redirect()
            ->route('admin.vehicles.show', $primaryVehicle)
            ->with('success', $flash);
    }

    /**
     * 4. Register as a Dispatcher (5-step wizard: Info & Pay -> Vehicle/Driver Assignment -> Access Management -> Review & Activate)
     */
    public function dispatcherCreate(Request $request): Response
    {
        $companies = Company::orderBy('legal_name')->get(['id', 'company_uid', 'legal_name']);
        $vehicles = Vehicle::with(['company:id,company_uid,legal_name', 'activeDriver:id,current_vehicle_id,full_legal_name'])
            ->orderBy('vehicle_uid')
            ->get(['id', 'vehicle_uid', 'company_id', 'unit_number', 'vehicle_type', 'year', 'make', 'model', 'status']);
        $drivers = Driver::with('company:id,company_uid,legal_name')
            ->orderBy('full_legal_name')
            ->get(['id', 'driver_uid', 'company_id', 'full_legal_name', 'status']);

        $draft = $request->integer('draft')
            ? RegistrationDraft::where('id', $request->integer('draft'))
                ->where('registration_type', 'dispatcher')
                ->first()
            : null;

        return Inertia::render('Admin/Registration/DispatcherRegistration', [
            'companies' => $companies,
            'vehicles' => $vehicles,
            'drivers' => $drivers,
            'paymentMethods' => DispatcherPaymentAgreement::PAYMENT_METHODS,
            'assignmentScopes' => Dispatcher::ASSIGNMENT_SCOPES,
            'managementLevels' => Dispatcher::MANAGEMENT_LEVELS,
            'permissionOptions' => Dispatcher::PERMISSIONS,
            'googleDriveConfigured' => $this->driveService->isConfigured(),
            'draft' => $draft,
        ]);
    }

    /**
     * Inline Quick-Register Dispatcher endpoint (used inside Register a Trucking Business -> Section G
     * so the user can register and immediately select a dispatcher without leaving the wizard).
     */
    public function dispatcherQuickStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_legal_name' => ['required', 'string', 'max:255'],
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
            'email' => ['required', 'email', 'max:255', 'unique:dispatchers,email'],
            'address' => ['required', 'string', 'max:1000'],
            'create_user_account' => ['nullable', 'boolean'],
            'account_password' => ['nullable', 'string', 'min:8', 'max:100'],
        ], [
            'email.unique' => 'A dispatcher with this email address is already registered.',
        ]);

        $dispatcher = null;

        DB::transaction(function () use ($request, $validated, &$dispatcher) {
            $userId = $request->user()?->id;
            $normalizedEmail = strtolower(trim($validated['email']));
            $defaultPermissions = ['dispatch_loads', 'view_assigned_vehicles', 'view_assigned_drivers'];
            $linkedUserId = null;

            if ($request->boolean('create_user_account')) {
                $existingUser = User::where('email', $normalizedEmail)->first();
                if ($existingUser) {
                    $linkedUserId = $existingUser->id;
                } else {
                    $rawPassword = ! empty($validated['account_password'])
                        ? $validated['account_password']
                        : Str::password(12, true, true, false, false);

                    $newUser = User::create([
                        'name' => $validated['full_legal_name'],
                        'email' => $normalizedEmail,
                        'password' => $rawPassword,
                        'role' => 'dispatcher',
                        'permissions' => $defaultPermissions,
                        'email_verified_at' => now(),
                    ]);
                    $linkedUserId = $newUser->id;
                }
            }

            $isAutoApproved = $request->user()?->isAdmin() ?? false;

            $dispatcher = Dispatcher::create([
                'user_id' => $linkedUserId,
                'full_legal_name' => $validated['full_legal_name'],
                'phone' => $validated['phone'],
                'email' => $normalizedEmail,
                'address' => $validated['address'],
                'assignment_scope' => 'assigned_vehicles',
                'management_level' => 'limited',
                'permissions' => $defaultPermissions,
                'registration_status' => $isAutoApproved ? 'Approved' : 'Pending Review',
                'status' => 'Active',
                'created_by' => $userId,
                'approved_by' => $isAutoApproved ? $userId : null,
                'approved_at' => $isAutoApproved ? now() : null,
            ]);
        });

        return response()->json([
            'dispatcher' => [
                'id' => $dispatcher->id,
                'dispatcher_uid' => $dispatcher->dispatcher_uid,
                'full_legal_name' => $dispatcher->full_legal_name,
                'email' => $dispatcher->email,
                'status' => $dispatcher->status,
            ],
        ], 201);
    }

    public function dispatcherStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'draft_id' => ['nullable', 'integer'],
            'full_legal_name' => ['required', 'string', 'max:255'],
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
            'email' => ['required', 'email', 'max:255', 'unique:dispatchers,email'],
            'address' => ['required', 'string', 'max:1000'],

            // Dispatcher Payment (separate from driver payment!)
            'setup_payment' => ['nullable', 'boolean'],
            'payment_method' => ['nullable', Rule::in(array_keys(DispatcherPaymentAgreement::PAYMENT_METHODS))],
            'rate_amount' => ['nullable', 'numeric', 'min:0'],
            'payment_frequency' => ['nullable', 'string', 'max:30'],
            'effective_date' => ['nullable', 'date'],
            'agreement_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],

            // Step 3: Assignment
            'company_id' => ['nullable', 'exists:companies,id'],
            'assignment_scope' => ['required', Rule::in(array_keys(Dispatcher::ASSIGNMENT_SCOPES))],
            'vehicle_ids' => ['nullable', 'array'],
            'vehicle_ids.*' => ['integer', 'exists:vehicles,id'],
            'driver_ids' => ['nullable', 'array'],
            'driver_ids.*' => ['integer', 'exists:drivers,id'],

            // Step 4: Access Management
            'management_level' => ['required', Rule::in(array_keys(Dispatcher::MANAGEMENT_LEVELS))],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', Rule::in(array_keys(Dispatcher::PERMISSIONS))],

            // Step 5: Optional Portal User Account
            'create_user_account' => ['nullable', 'boolean'],
            'account_password' => ['nullable', 'string', 'min:8', 'max:100'],
        ], [
            'email.unique' => 'A dispatcher with this email address is already registered.',
        ]);

        $dispatcher = null;
        $generatedTempPassword = null;

        DB::transaction(function () use ($request, $validated, &$dispatcher, &$generatedTempPassword) {
            $userId = $request->user()?->id;
            $permissions = array_values(array_unique($validated['permissions'] ?? []));
            $linkedUserId = null;

            if ($request->boolean('create_user_account')) {
                $normalizedEmail = strtolower(trim($validated['email']));
                $existingUser = User::where('email', $normalizedEmail)->first();
                if ($existingUser) {
                    $linkedUserId = $existingUser->id;
                    if (! $existingUser->isAdmin()) {
                        $updateData = [
                            'role' => 'dispatcher',
                            'permissions' => $permissions,
                            'email_verified_at' => $existingUser->email_verified_at ?? now(),
                        ];
                        if (! empty($validated['account_password'])) {
                            $updateData['password'] = $validated['account_password'];
                        }
                        $existingUser->update($updateData);
                    }
                } else {
                    $rawPassword = ! empty($validated['account_password'])
                        ? $validated['account_password']
                        : Str::password(12, true, true, false, false);

                    if (empty($validated['account_password'])) {
                        $generatedTempPassword = $rawPassword;
                    }

                    $newUser = User::create([
                        'name' => $validated['full_legal_name'],
                        'email' => $normalizedEmail,
                        'password' => $rawPassword,
                        'role' => 'dispatcher',
                        'permissions' => $permissions,
                        'email_verified_at' => now(),
                    ]);
                    $linkedUserId = $newUser->id;
                }
            }

            $isAutoApproved = $request->user()?->isAdmin() && $request->boolean('activate_immediately');
            $regStatus = $isAutoApproved ? 'Approved' : 'Pending Review';

            $dispatcher = Dispatcher::create([
                'user_id' => $linkedUserId,
                'company_id' => $validated['company_id'] ?? null,
                'full_legal_name' => $validated['full_legal_name'],
                'phone' => $validated['phone'],
                'email' => $validated['email'],
                'address' => $validated['address'],
                'assignment_scope' => $validated['assignment_scope'],
                'management_level' => $validated['management_level'],
                'permissions' => $permissions,
                'registration_status' => $regStatus,
                'status' => 'Active',
                'created_by' => $userId,
                'approved_by' => $isAutoApproved ? $userId : null,
                'approved_at' => $isAutoApproved ? now() : null,
            ]);

            // Dispatcher Payment Agreement (strictly separate from driver payments!)
            $hasPayment = false;
            $setupPay = $request->boolean('setup_payment', true);
            if ($setupPay && ! empty($validated['payment_method']) && isset($validated['rate_amount']) && $validated['rate_amount'] !== '') {
                $hasPayment = true;
                $agreementMeta = null;
                if ($request->hasFile('agreement_file')) {
                    $agreementMeta = $this->driveService->uploadFile(
                        $request->file('agreement_file'),
                        "Dispatchers/{$dispatcher->dispatcher_uid}/Agreements",
                        'dispatcher_agreement'
                    );
                }

                DispatcherPaymentAgreement::create([
                    'dispatcher_id' => $dispatcher->id,
                    'company_id' => $validated['company_id'] ?? null,
                    'payment_method' => $validated['payment_method'],
                    'rate_amount' => (float) $validated['rate_amount'],
                    'payment_frequency' => $validated['payment_frequency'] ?: 'Weekly',
                    'effective_date' => ! empty($validated['effective_date']) ? $validated['effective_date'] : now()->toDateString(),
                    'agreement_file_name' => $agreementMeta['file_name'] ?? null,
                    'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
                    'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
                    'is_active' => true,
                    'created_by' => $userId,
                ]);
            }

            // Historical Vehicle & Driver Assignments
            $vehicleIds = array_values(array_unique($validated['vehicle_ids'] ?? []));
            $driverIds = array_values(array_unique($validated['driver_ids'] ?? []));

            foreach ($vehicleIds as $vid) {
                $v = Vehicle::find($vid);
                DispatcherAssignment::create([
                    'dispatcher_id' => $dispatcher->id,
                    'company_id' => $v?->company_id ?? ($validated['company_id'] ?? null),
                    'vehicle_id' => $vid,
                    'assignment_scope' => $validated['assignment_scope'],
                    'assigned_at' => now(),
                    'reason' => 'Initial vehicle assignment during dispatcher registration',
                    'assigned_by' => $userId,
                ]);
            }

            foreach ($driverIds as $did) {
                $d = Driver::find($did);
                DispatcherAssignment::create([
                    'dispatcher_id' => $dispatcher->id,
                    'company_id' => $d?->company_id ?? ($validated['company_id'] ?? null),
                    'driver_id' => $did,
                    'assignment_scope' => $validated['assignment_scope'],
                    'assigned_at' => now(),
                    'reason' => 'Initial driver assignment during dispatcher registration',
                    'assigned_by' => $userId,
                ]);
            }

            if (empty($vehicleIds) && empty($driverIds) && ! empty($validated['company_id'])) {
                DispatcherAssignment::create([
                    'dispatcher_id' => $dispatcher->id,
                    'company_id' => $validated['company_id'],
                    'assignment_scope' => $validated['assignment_scope'],
                    'assigned_at' => now(),
                    'reason' => 'Company-level scope assignment during registration',
                    'assigned_by' => $userId,
                ]);
            }

            // Admin Review Queue submission
            RegistrationSubmission::create([
                'registration_type' => 'dispatcher',
                'applicant_name' => $dispatcher->full_legal_name,
                'company_id' => $validated['company_id'] ?? null,
                'dispatcher_id' => $dispatcher->id,
                'documents_status' => 'N/A',
                'payment_status' => $hasPayment ? 'Payment Set' : 'Skipped',
                'status' => $regStatus,
                'summary_snapshot' => [
                    'management_level' => $dispatcher->management_level,
                    'assignment_scope' => $dispatcher->assignment_scope,
                    'vehicles_count' => count($vehicleIds),
                    'drivers_count' => count($driverIds),
                ],
                'submitted_by' => $userId,
                'reviewed_by' => $isAutoApproved ? $userId : null,
                'reviewed_at' => $isAutoApproved ? now() : null,
            ]);

            if (! empty($validated['draft_id'])) {
                RegistrationDraft::where('id', $validated['draft_id'])->delete();
            }
        });

        $flash = "Dispatcher {$dispatcher->full_legal_name} ({$dispatcher->dispatcher_uid}) registered successfully.";
        if ($generatedTempPassword) {
            $flash .= " Temporary portal password: {$generatedTempPassword}";
        }

        return redirect()
            ->route('admin.dispatchers.show', $dispatcher)
            ->with('success', $flash);
    }

    /**
     * Save progress & continue later (for any registration wizard).
     */
    public function saveDraft(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'draft_id' => ['nullable', 'integer'],
            'registration_type' => ['required', Rule::in(['trucking_business', 'driver', 'wft', 'dispatcher'])],
            'title' => ['nullable', 'string', 'max:255'],
            'current_step' => ['required', 'integer', 'min:1', 'max:10'],
            'payload' => ['required', 'array'],
        ]);

        if (! empty($validated['draft_id'])) {
            $draft = RegistrationDraft::find($validated['draft_id']);
            if ($draft) {
                $draft->update([
                    'title' => $validated['title'] ?: $draft->title,
                    'current_step' => $validated['current_step'],
                    'payload' => $validated['payload'],
                ]);

                return redirect()
                    ->route('admin.registration.index')
                    ->with('success', "Draft {$draft->draft_uid} updated. You can continue anytime from Saved Drafts.");
            }
        }

        $draft = RegistrationDraft::create([
            'registration_type' => $validated['registration_type'],
            'title' => $validated['title'] ?: 'Untitled Draft',
            'current_step' => $validated['current_step'],
            'payload' => $validated['payload'],
            'user_id' => $request->user()?->id,
        ]);

        return redirect()
            ->route('admin.registration.index')
            ->with('success', "Progress saved as {$draft->draft_uid}. You can continue anytime from Saved Drafts.");
    }

    public function deleteDraft(RegistrationDraft $draft): RedirectResponse
    {
        $uid = $draft->draft_uid;
        $draft->delete();

        return back()->with('success', "Saved draft {$uid} removed.");
    }
}
