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
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DriverController extends Controller
{
    public function __construct(
        private GoogleDriveService $driveService,
        private DriverQualificationService $qualificationService,
    ) {}

    public function show(Driver $driver): Response
    {
        $driver->load([
            'company:id,company_uid,legal_name,usdot_number',
            'ownerCompany:id,company_uid,legal_name,usdot_number',
            'currentVehicle',
            'documents.reviewer:id,name',
            'paymentSetups',
            'assignments.vehicle:id,vehicle_uid,unit_number,vehicle_type,year,make,model',
            'assignments.assignedByUser:id,name',
        ]);

        $availableVehicles = Vehicle::query()
            ->when($driver->company_id, fn ($q) => $q->where('company_id', $driver->company_id))
            ->where('status', 'Active')
            ->orderBy('unit_number')
            ->get();

        $vehiclesWithQualification = $availableVehicles->map(function (Vehicle $v) use ($driver) {
            $check = $this->qualificationService->check($driver, $v);

            return [
                ...$v->toArray(),
                'qualification' => $check,
            ];
        });

        $companies = Company::orderBy('legal_name')->get(['id', 'company_uid', 'legal_name', 'usdot_number']);

        return Inertia::render('Admin/Registration/DriverShow', [
            'driver' => $driver,
            'availableVehicles' => $vehiclesWithQualification,
            'companies' => $companies,
            'documentTypes' => Driver::ALL_DOCUMENT_TYPES,
            'documentStatuses' => CompanyDocument::STATUSES,
            'endorsementOptions' => Driver::ENDORSEMENTS,
            'paymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'flashSuccess' => session('success'),
            'generatedUploadLink' => session('generatedUploadLink'),
        ]);
    }

    public function linkCompany(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'company_id' => ['required', 'exists:companies,id'],
        ]);

        $driver->update(['company_id' => $validated['company_id']]);

        return back()->with('success', 'Driver connected to company profile.');
    }

    public function assignVehicle(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'vehicle_id' => ['required', 'exists:vehicles,id'],
            'assignment_type' => ['required', Rule::in(['permanent', 'temporary'])],
            'reason' => ['required', 'string', 'max:500'],
            'update_payment' => ['nullable', 'boolean'],
            'payment_method' => ['nullable', 'required_if:update_payment,true', Rule::in(array_keys(DriverPaymentSetup::PAYMENT_METHODS))],
            'rate_amount' => ['nullable', 'required_if:update_payment,true', 'numeric', 'min:0'],
            'payment_frequency' => ['nullable', 'string', 'max:30'],
            'effective_date' => ['nullable', 'date'],
        ]);

        $vehicle = Vehicle::findOrFail($validated['vehicle_id']);
        $check = $this->qualificationService->check($driver, $vehicle);

        if (! $check['qualified']) {
            return back()->withErrors([
                'vehicle_id' => implode(' ', $check['errors']),
            ]);
        }

        DB::transaction(function () use ($request, $driver, $vehicle, $validated) {
            DriverVehicleAssignment::where('driver_id', $driver->id)
                ->whereNull('unassigned_at')
                ->update(['unassigned_at' => now()]);

            DriverVehicleAssignment::create([
                'driver_id' => $driver->id,
                'vehicle_id' => $vehicle->id,
                'company_id' => $driver->company_id ?? $vehicle->company_id,
                'assignment_type' => $validated['assignment_type'],
                'assigned_at' => now(),
                'reason' => $validated['reason'],
                'payment_updated' => $request->boolean('update_payment'),
                'assigned_by' => $request->user()?->id,
            ]);

            $driver->update([
                'current_vehicle_id' => $vehicle->id,
            ]);

            // Effective-dated payment update (never deletes or recalculates completed settlements)
            if ($request->boolean('update_payment') && ! empty($validated['payment_method'])) {
                $effDate = $validated['effective_date'] ?: now()->toDateString();

                DriverPaymentSetup::where('driver_id', $driver->id)
                    ->where('is_active', true)
                    ->update([
                        'is_active' => false,
                        'effective_end_date' => $effDate,
                    ]);

                DriverPaymentSetup::create([
                    'driver_id' => $driver->id,
                    'vehicle_id' => $vehicle->id,
                    'vehicle_type' => $vehicle->vehicle_type,
                    'payment_method' => $validated['payment_method'],
                    'rate_amount' => $validated['rate_amount'],
                    'payment_frequency' => $validated['payment_frequency'] ?: 'Weekly',
                    'effective_date' => $effDate,
                    'effective_on_first_load' => false,
                    'is_active' => true,
                    'notes' => "Updated upon {$validated['assignment_type']} move to {$vehicle->vehicle_type} ({$vehicle->vehicle_uid}): {$validated['reason']}",
                ]);
            }
        });

        return back()->with('success', "Driver assigned to {$vehicle->vehicle_type} ({$vehicle->vehicle_uid}).");
    }

    public function unassignVehicle(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        DriverVehicleAssignment::where('driver_id', $driver->id)
            ->whereNull('unassigned_at')
            ->update([
                'unassigned_at' => now(),
                'reason' => $validated['reason'] ?: 'Unassigned by admin',
            ]);

        $driver->update(['current_vehicle_id' => null]);

        return back()->with('success', 'Driver unassigned from vehicle. Assignment history preserved.');
    }

    public function storePaymentSetup(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'vehicle_type' => ['nullable', 'string', 'max:50'],
            'payment_method' => ['required', Rule::in(array_keys(DriverPaymentSetup::PAYMENT_METHODS))],
            'rate_amount' => ['required', 'numeric', 'min:0'],
            'payment_frequency' => ['required', 'string', 'max:30'],
            'effective_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
            'pay_agreement' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $agreementMeta = null;
        if ($request->hasFile('pay_agreement')) {
            $agreementMeta = $this->driveService->uploadFile(
                $request->file('pay_agreement'),
                "Drivers/{$driver->driver_uid}/Agreements",
                'pay_agreement'
            );
        }

        $effDate = $validated['effective_date'] ?? null;

        // Effective-dated history: close previous active setup without deleting or recalculating past settlements
        DriverPaymentSetup::where('driver_id', $driver->id)
            ->where('is_active', true)
            ->update([
                'is_active' => false,
                'effective_end_date' => $effDate ?: now()->toDateString(),
            ]);

        DriverPaymentSetup::create([
            'driver_id' => $driver->id,
            'vehicle_id' => $driver->current_vehicle_id,
            'vehicle_type' => $validated['vehicle_type'] ?: $driver->currentVehicle?->vehicle_type,
            'payment_method' => $validated['payment_method'],
            'rate_amount' => $validated['rate_amount'],
            'payment_frequency' => $validated['payment_frequency'],
            'effective_date' => $effDate,
            'effective_on_first_load' => empty($effDate),
            'agreement_file_name' => $agreementMeta['file_name'] ?? null,
            'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
            'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
            'agreement_local_path' => $agreementMeta['local_path'] ?? null,
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
        ]);

        return back()->with('success', 'Effective-dated driver payment setup saved. Previous rate history preserved.');
    }

    public function uploadDocument(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'document_type' => ['required', Rule::in(array_keys(Driver::ALL_DOCUMENT_TYPES))],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'expires_at' => ['nullable', 'date'],
        ]);

        $meta = $this->driveService->uploadFile(
            $request->file('file'),
            "Drivers/{$driver->driver_uid}",
            $validated['document_type']
        );

        DriverDocument::updateOrCreate(
            [
                'driver_id' => $driver->id,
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

        $driver->syncRegistrationStatus();

        return back()->with('success', Driver::ALL_DOCUMENT_TYPES[$validated['document_type']].' uploaded successfully.');
    }

    public function reviewDocument(Request $request, Driver $driver, DriverDocument $document): RedirectResponse
    {
        abort_unless($document->driver_id === $driver->id, 404);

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

        $driver->syncRegistrationStatus();

        return back()->with('success', 'Driver document status updated to '.$validated['status'].'.');
    }

    public function sendUploadLink(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'recipient_email' => ['required', 'email', 'max:255'],
            'requested_documents' => ['nullable', 'array'],
            'message' => ['nullable', 'string', 'max:1000'],
        ]);

        $link = DocumentUploadLink::create([
            'target_type' => 'driver',
            'target_id' => $driver->id,
            'recipient_email' => $validated['recipient_email'],
            'requested_documents' => ! empty($validated['requested_documents'])
                ? $validated['requested_documents']
                : array_keys(Driver::ALL_DOCUMENT_TYPES),
            'message' => $validated['message'] ?? "Please upload your required driver documents for {$driver->full_legal_name}.",
            'created_by' => $request->user()?->id,
        ]);

        $url = route('public.document-upload.show', ['token' => $link->token]);

        try {
            Mail::to($validated['recipient_email'])->send(new DocumentUploadRequestMail(
                uploadLink: $link,
                recipientName: $driver->full_legal_name,
                profileName: $driver->full_legal_name,
                profileUid: $driver->driver_uid,
                uploadUrl: $url,
                requestedDocumentLabels: DocumentUploadRequestMail::resolveLabels('driver', $link->requested_documents ?? []),
            ));
        } catch (\Throwable) {
            // Safe fallback
        }

        return back()
            ->with('success', "Secure upload link created for {$validated['recipient_email']}.")
            ->with('generatedUploadLink', $url);
    }
}
