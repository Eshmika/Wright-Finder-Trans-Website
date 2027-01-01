<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\DocumentUploadRequestMail;
use App\Mail\DriverPortalInvitationMail;
use App\Models\AuditLog;
use App\Models\AuthActivityLog;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\Dispatcher;
use App\Models\DocumentUploadLink;
use App\Models\Driver;
use App\Models\DriverAccount;
use App\Models\DriverAvailabilityLog;
use App\Models\DriverDocument;
use App\Models\DriverExpense;
use App\Models\DriverPaymentSetup;
use App\Models\DriverVehicleAssignment;
use App\Models\Invoice;
use App\Models\Load;
use App\Models\PortalMessage;
use App\Models\PortalNotification;
use App\Models\User;
use App\Models\Vehicle;
use App\Services\DriverAvailabilityService;
use App\Services\DriverQualificationService;
use App\Services\GoogleDriveService;
use App\Services\InvoiceCalculationService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DriverController extends Controller
{
    public function __construct(
        private GoogleDriveService $driveService,
        private DriverQualificationService $qualificationService,
        private DriverAvailabilityService $availabilityService,
        private InvoiceCalculationService $invoiceService,
    ) {}

    /**
     * Driver Dashboard: view all drivers (active & archived), search/filter by name, ID, company, status, availability.
     */
    public function index(): Response
    {
        $drivers = Driver::with([
            'company:id,company_uid,legal_name,is_wft_company',
            'currentVehicle:id,vehicle_uid,unit_number,vehicle_type,year,make,model',
            'activePaymentSetup',
            'portalAccount:id,driver_id,username,email,is_suspended,must_change_password,invitation_sent_at,last_login_at',
        ])
            ->withCount(['loads', 'invoices', 'documents'])
            ->latest()
            ->get();

        $companies = Company::orderBy('legal_name')->get(['id', 'company_uid', 'legal_name']);

        return Inertia::render('Admin/Drivers/Index', [
            'drivers' => $drivers,
            'companies' => $companies,
            'profileStatuses' => Driver::PROFILE_STATUSES,
            'availabilityStatuses' => Driver::AVAILABILITY_STATUSES,
            'paymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'stats' => [
                'total' => $drivers->whereNull('archived_at')->count(),
                'active' => $drivers->whereNull('archived_at')->where('status', 'Active')->count(),
                'available' => $drivers->whereNull('archived_at')->where('availability_status', 'Available')->count(),
                'on_load' => $drivers->whereNull('archived_at')->where('availability_status', 'On Load')->count(),
                'archived' => $drivers->whereNotNull('archived_at')->count(),
            ],
            'flashSuccess' => session('success'),
        ]);
    }

    public function show(Request $request, Driver $driver): Response
    {
        $driver->load([
            'portalAccount:id,driver_id,username,email,is_suspended,suspended_at,must_change_password,invitation_sent_at,last_login_at,last_login_ip',
            'company:id,company_uid,legal_name,usdot_number,mc_number,is_wft_company',
            'ownerCompany:id,company_uid,legal_name,usdot_number',
            'currentVehicle.trailers',
            'documents.reviewer:id,name',
            'paymentSetups.updatedByUser:id,name',
            'assignments.vehicle:id,vehicle_uid,unit_number,vehicle_type,year,make,model',
            'assignments.assignedByUser:id,name',
            'availabilityLogs.changer:id,name',
            'loads.vehicle:id,vehicle_uid,unit_number,vehicle_type',
            'loads.trailer:id,trailer_uid,trailer_reference_id',
            'loads.dispatcher:id,dispatcher_uid,full_legal_name',
            'expenses.vehicle:id,vehicle_uid,unit_number',
            'invoices',
            'messages.sender:id,name,role',
            'messages.senderDriver:id,full_legal_name',
        ]);

        $availableVehicles = Vehicle::with('trailers:id,vehicle_id,trailer_uid,trailer_reference_id')
            ->when($driver->company_id, fn ($q) => $q->where('company_id', $driver->company_id))
            ->where('status', 'Active')
            ->orderBy('unit_number')
            ->get();

        $vehiclesWithQualification = $availableVehicles->map(function (Vehicle $v) use ($driver) {
            return [
                ...$v->toArray(),
                'qualification' => $this->qualificationService->check($driver, $v),
            ];
        });

        $companies = Company::orderBy('legal_name')->get(['id', 'company_uid', 'legal_name', 'usdot_number', 'is_wft_company']);
        $dispatchers = Dispatcher::orderBy('full_legal_name')->get(['id', 'dispatcher_uid', 'full_legal_name']);

        $auditLogs = AuditLog::with('performer:id,name')
            ->where('auditable_type', 'driver')
            ->where('auditable_id', $driver->id)
            ->latest()
            ->take(50)
            ->get();

        $authLogs = $driver->portalAccount
            ? AuthActivityLog::with('performer:id,name')
                ->where('driver_account_id', $driver->portalAccount->id)
                ->latest()
                ->take(30)
                ->get()
            : collect();

        $detectedArrangement = $this->invoiceService->detectOperatingArrangement($driver);

        return Inertia::render('Admin/Registration/DriverShow', [
            'driver' => $driver,
            'availableVehicles' => $vehiclesWithQualification,
            'companies' => $companies,
            'dispatchers' => $dispatchers,
            'documentTypes' => Driver::ALL_DOCUMENT_TYPES,
            'documentStatuses' => CompanyDocument::STATUSES,
            'endorsementOptions' => Driver::ENDORSEMENTS,
            'paymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'profileStatuses' => Driver::PROFILE_STATUSES,
            'availabilityStatuses' => Driver::AVAILABILITY_STATUSES,
            'loadStatuses' => Load::STATUSES,
            'expenseCategories' => DriverExpense::CATEGORIES,
            'expenseEntryTypes' => DriverExpense::ENTRY_TYPES,
            'invoiceArrangements' => Invoice::ARRANGEMENTS,
            'detectedArrangement' => $detectedArrangement,
            'defaultPayPeriod' => $this->invoiceService->defaultWeeklyPeriod(),
            'auditLogs' => $auditLogs,
            'authLogs' => $authLogs,
            'driverLoginUrl' => route('driver.login'),
            'suggestedUsername' => $driver->portalAccount?->username ?? DriverAccount::generateDefaultUsername($driver->full_legal_name),
            'isAdmin' => $request->user()?->isAdmin() ?? false,
            'flashSuccess' => session('success'),
            'generatedUploadLink' => session('generatedUploadLink'),
            'driverCredentials' => session('driverCredentials'),
        ]);
    }

    /**
     * Edit Driver Profile (personal info, license info, hire date & emergency contact).
     */
    public function update(Request $request, Driver $driver): RedirectResponse
    {
        $tenDigitPhoneRule = function (string $attribute, mixed $value, \Closure $fail) {
            if ($value === null || trim((string) $value) === '') {
                return;
            }
            $digits = preg_replace('/\D+/', '', (string) $value);
            if (strlen($digits) !== 10) {
                $fail('The phone number must contain exactly 10 digits.');
            }
        };

        $validated = $request->validate([
            'full_legal_name' => ['required', 'string', 'max:255'],
            'date_of_birth' => ['required', 'date'],
            'hire_date' => ['nullable', 'date'],
            'phone' => ['required', 'string', 'max:40', $tenDigitPhoneRule],
            'email' => ['required', 'email', 'max:255', Rule::unique('drivers', 'email')->ignore($driver->id)],
            'address' => ['required', 'string', 'max:1000'],
            'emergency_contact_name' => ['nullable', 'string', 'max:255'],
            'emergency_contact_relationship' => ['nullable', 'string', 'max:80'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],
            'license_number' => ['required', 'string', 'max:80'],
            'license_state' => ['required', 'string', 'max:20'],
            'license_category' => ['required', Rule::in(['CDL', 'Driver License'])],
            'license_class' => ['nullable', 'string', 'max:30'],
            'endorsements' => ['nullable', 'array'],
            'restrictions' => ['nullable', 'string', 'max:255'],
            'license_expires_at' => ['required', 'date'],
            'medical_card_expires_at' => ['nullable', 'date'],
        ]);

        $old = $driver->only(array_keys($validated));
        $driver->update($validated);

        if ($driver->portalAccount) {
            $driver->portalAccount->update([
                'email' => strtolower(trim($validated['email'])),
            ]);
        }

        AuditLog::record(
            'driver',
            $driver->id,
            'Profile Updated',
            "Updated personal & emergency contact details for {$driver->full_legal_name}",
            $old,
            $validated,
        );

        return back()->with('success', 'Driver profile updated successfully.');
    }

    /**
     * Update Driver Availability (Available, On Load, Off Duty, On Leave, Unavailable) with history log.
     */
    public function updateAvailability(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'availability_status' => ['required', Rule::in(Driver::AVAILABILITY_STATUSES)],
            'reason' => ['nullable', 'string', 'max:500'],
            'effective_until' => ['nullable', 'date'],
        ]);

        $previous = $driver->availability_status;
        $driver->update(['availability_status' => $validated['availability_status']]);

        DriverAvailabilityLog::create([
            'driver_id' => $driver->id,
            'previous_status' => $previous,
            'new_status' => $validated['availability_status'],
            'effective_from' => now(),
            'effective_until' => ! empty($validated['effective_until']) ? Carbon::parse($validated['effective_until']) : null,
            'reason' => $validated['reason'] ?? null,
            'changed_by' => $request->user()?->id,
        ]);

        AuditLog::record(
            'driver',
            $driver->id,
            'Availability Updated',
            "Availability changed: {$previous} → {$validated['availability_status']}".($validated['reason'] ? " ({$validated['reason']})" : ''),
        );

        return back()->with('success', "Driver availability updated to {$validated['availability_status']}.");
    }

    /**
     * Update Driver Status, Archive, Restore, or Delete (Admin).
     */
    public function updateStatus(Request $request, Driver $driver): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only Admin can change driver profile status or archive.');

        $validated = $request->validate([
            'action' => ['required', Rule::in(['change_status', 'archive', 'restore'])],
            'status' => ['nullable', Rule::in(Driver::PROFILE_STATUSES)],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $prev = $driver->status;

        if ($validated['action'] === 'archive') {
            $driver->update([
                'status' => 'Archived',
                'availability_status' => 'Unavailable',
                'archived_at' => now(),
            ]);
            if ($driver->portalAccount) {
                $driver->portalAccount->update(['is_suspended' => true, 'suspended_at' => now()]);
                AuthActivityLog::logEvent(null, $driver->portalAccount->username, 'account_suspended', 'Driver profile archived by Admin', null, $driver->portalAccount->id);
            }
            AuditLog::record('driver', $driver->id, 'Profile Archived', "Status {$prev} → Archived. All history retained.");

            return back()->with('success', 'Driver profile archived. All history is preserved and can be restored anytime.');
        }

        if ($validated['action'] === 'restore') {
            $driver->update([
                'status' => 'Active',
                'availability_status' => 'Available',
                'archived_at' => null,
            ]);
            if ($driver->portalAccount) {
                $driver->portalAccount->update(['is_suspended' => false, 'suspended_at' => null]);
                AuthActivityLog::logEvent(null, $driver->portalAccount->username, 'account_reactivated', 'Driver profile restored by Admin', null, $driver->portalAccount->id);
            }
            AuditLog::record('driver', $driver->id, 'Profile Restored', 'Archived profile restored to Active.');

            return back()->with('success', 'Driver profile restored to Active.');
        }

        $newStatus = $validated['status'] ?: 'Active';
        $driver->update([
            'status' => $newStatus,
            'archived_at' => $newStatus === 'Archived' ? now() : null,
        ]);

        if ($newStatus === 'Suspended' && $driver->portalAccount) {
            $driver->portalAccount->update(['is_suspended' => true, 'suspended_at' => now()]);
            AuthActivityLog::logEvent(null, $driver->portalAccount->username, 'account_suspended', $validated['reason'] ?: 'Driver suspended', null, $driver->portalAccount->id);
        }

        AuditLog::record('driver', $driver->id, 'Status Updated', "{$prev} → {$newStatus}".($validated['reason'] ? " ({$validated['reason']})" : ''));

        return back()->with('success', "Driver status updated to {$newStatus}.");
    }

    public function destroy(Request $request, Driver $driver): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only Admin can delete a driver profile.');

        if ($driver->portalAccount) {
            $driver->portalAccount->update(['is_suspended' => true, 'suspended_at' => now()]);
        }

        AuditLog::record('driver', $driver->id, 'Profile Deleted', "Driver {$driver->full_legal_name} ({$driver->driver_uid}) soft-deleted by Admin.");
        $driver->delete();

        return redirect()->route('admin.drivers.index')->with('success', "Driver profile {$driver->driver_uid} deleted.");
    }

    /**
     * Dedicated Driver Portal Account Management (`driver_accounts` table — completely separate from Admin `users`).
     * Admin can create username & email invitation to driver, resend invitation, reset username/password,
     * issue temporary password (forced change on first login), or suspend/reactivate login.
     */
    public function managePortalAccount(Request $request, Driver $driver): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only Admin can manage driver portal logins.');

        $validated = $request->validate([
            'action' => ['required', Rule::in(['create_or_update', 'temp_password', 'resend_invite', 'suspend', 'reactivate'])],
            'username' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/'],
            'password' => $request->input('action') === 'temp_password'
                ? ['nullable', 'string', 'min:6', 'max:20', 'regex:/^[0-9]+$/']
                : ['nullable', 'string', 'min:8', 'max:100'],
            'send_email' => ['nullable', 'boolean'],
        ], [
            'password.regex' => 'Temporary password must contain numbers only.',
            'password.min' => $request->input('action') === 'temp_password'
                ? 'Temporary password must be at least 6 digits (numbers only).'
                : 'Password must be at least 8 characters.',
        ]);

        $email = strtolower(trim($driver->email));
        $account = $driver->portalAccount;

        // Validate unique username strictly within `driver_accounts`
        if (! empty($validated['username'])) {
            $dup = DriverAccount::where('username', $validated['username'])
                ->when($account, fn ($q) => $q->where('id', '!=', $account->id))
                ->exists();
            if ($dup) {
                return back()->withErrors(['username' => 'This driver username is already taken.']);
            }
        }

        if ($validated['action'] === 'suspend') {
            if (! $account) {
                return back()->withErrors(['account' => 'Driver does not have a portal account yet.']);
            }
            $account->update(['is_suspended' => true, 'suspended_at' => now()]);
            AuthActivityLog::logEvent(null, $account->username, 'account_suspended', 'Driver portal access suspended by Admin', null, $account->id);
            AuditLog::record('driver', $driver->id, 'Driver Login Suspended', 'Dedicated driver portal login suspended by Admin.');

            return back()->with('success', 'Driver portal login deactivated/suspended.');
        }

        if ($validated['action'] === 'reactivate') {
            if (! $account) {
                return back()->withErrors(['account' => 'Driver does not have a portal account yet.']);
            }
            $account->update(['is_suspended' => false, 'suspended_at' => null]);
            AuthActivityLog::logEvent(null, $account->username, 'account_reactivated', 'Driver portal access reactivated by Admin', null, $account->id);
            AuditLog::record('driver', $driver->id, 'Driver Login Reactivated', 'Dedicated driver portal login reactivated by Admin.');

            return back()->with('success', 'Driver portal login reactivated.');
        }

        $isNewAccount = ! $account;
        $defaultUsername = ($validated['username'] ?? null) ?: ($account?->username ?: DriverAccount::generateDefaultUsername($driver->full_legal_name, $account?->id));
        $isTemp = $validated['action'] === 'temp_password'
            || $validated['action'] === 'resend_invite'
            || ($isNewAccount && empty($validated['password']));

        $plainPasswordToShare = null;
        if ($isNewAccount || $isTemp || ! empty($validated['password'])) {
            $plainPasswordToShare = ! empty($validated['password'])
                ? $validated['password']
                : DriverAccount::generateNumericTempPassword(8);
        }

        if ($isNewAccount) {
            $account = DriverAccount::create([
                'driver_id' => $driver->id,
                'username' => $defaultUsername,
                'email' => $email,
                'password' => $plainPasswordToShare,
                'must_change_password' => $isTemp,
                'is_suspended' => false,
                'invitation_sent_at' => now(),
            ]);
        } else {
            $updates = ['email' => $email];
            if (! empty($validated['username'])) {
                $updates['username'] = $validated['username'];
            }
            if ($plainPasswordToShare !== null) {
                $updates['password'] = $plainPasswordToShare;
                $updates['must_change_password'] = $isTemp;
            }
            if (in_array($validated['action'], ['resend_invite', 'temp_password'], true)) {
                $updates['invitation_sent_at'] = now();
            }
            $account->update($updates);
        }

        $eventType = match ($validated['action']) {
            'temp_password' => 'temp_password_issued',
            'resend_invite' => 'invitation_sent',
            default => $isNewAccount ? 'invitation_sent' : ($plainPasswordToShare ? 'password_reset' : 'username_updated'),
        };

        $actionLabel = match ($validated['action']) {
            'temp_password' => 'Temporary Password Issued',
            'resend_invite' => 'Driver Portal Invitation (Resent)',
            default => $isNewAccount ? 'Driver Portal Invitation' : 'Driver Portal Credentials Updated',
        };

        // Email invitation / credentials directly to Driver's email address!
        $loginUrl = route('driver.login');
        $emailSent = false;
        if ($request->boolean('send_email', true)) {
            try {
                Mail::to($email)->send(new DriverPortalInvitationMail(
                    driver: $driver,
                    account: $account,
                    loginUrl: $loginUrl,
                    plainPassword: $plainPasswordToShare,
                    mustChangePassword: (bool) $account->must_change_password,
                    actionLabel: $actionLabel,
                ));
                $emailSent = true;
            } catch (\Throwable) {
                $emailSent = false;
            }
        }

        AuthActivityLog::logEvent(null, $account->username, $eventType, "{$actionLabel} (Email to {$email})", null, $account->id);
        AuditLog::record('driver', $driver->id, $actionLabel, "Driver Username: {$account->username} | Email: {$email}");
        PortalNotification::notifyDriver($driver->id, $actionLabel, 'Your Wright Finder Trans Driver Portal credentials were updated by Admin.', 'info');

        $msg = $emailSent
            ? "{$actionLabel} emailed to {$email} (Username: {$account->username})."
            : "{$actionLabel} saved for {$account->username} ({$email}). Share the credentials below with the driver.";

        return back()
            ->with('success', $msg)
            ->with('driverCredentials', [
                'username' => $account->username,
                'email' => $email,
                'password' => $plainPasswordToShare,
                'must_change_password' => (bool) $account->must_change_password,
                'login_url' => $loginUrl,
                'email_sent' => $emailSent,
            ]);
    }

    public function linkCompany(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'company_id' => ['required', 'exists:companies,id'],
        ]);

        $driver->update(['company_id' => $validated['company_id']]);
        AuditLog::record('driver', $driver->id, 'Company Linked', "Connected to Company #{$validated['company_id']}. Earnings history retained.");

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

        // Availability guard
        $avail = $this->availabilityService->checkForVehicleAssignment($driver);
        if (! $avail['available']) {
            return back()->withErrors(['vehicle_id' => implode(' ', $avail['errors'])]);
        }

        $vehicle = Vehicle::findOrFail($validated['vehicle_id']);
        $check = $this->qualificationService->check($driver, $vehicle);
        if (! $check['qualified']) {
            return back()->withErrors(['vehicle_id' => implode(' ', $check['errors'])]);
        }

        $prevVehicleUid = $driver->currentVehicle?->vehicle_uid ?? 'Unassigned';

        DB::transaction(function () use ($request, $driver, $vehicle, $validated, $prevVehicleUid) {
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

            $driver->update(['current_vehicle_id' => $vehicle->id]);

            if ($request->boolean('update_payment') && ! empty($validated['payment_method'])) {
                $effDate = $validated['effective_date'] ?: now()->toDateString();
                $prevPay = DriverPaymentSetup::where('driver_id', $driver->id)->where('is_active', true)->latest()->first();
                $prevRate = $prevPay ? (float) $prevPay->rate_amount : null;
                $newRate = (float) $validated['rate_amount'];
                $changeType = $prevRate === null ? 'Initial' : ($newRate > $prevRate ? 'Increase' : ($newRate < $prevRate ? 'Decrease' : 'No Change'));

                DriverPaymentSetup::where('driver_id', $driver->id)
                    ->where('is_active', true)
                    ->update(['is_active' => false, 'effective_end_date' => $effDate]);

                DriverPaymentSetup::create([
                    'driver_id' => $driver->id,
                    'vehicle_id' => $vehicle->id,
                    'vehicle_type' => $vehicle->vehicle_type,
                    'payment_method' => $validated['payment_method'],
                    'rate_amount' => $newRate,
                    'previous_rate' => $prevRate,
                    'change_type' => $changeType,
                    'change_reason' => "Vehicle change ({$prevVehicleUid} → {$vehicle->vehicle_uid}): {$validated['reason']}",
                    'updated_by' => $request->user()?->id,
                    'payment_frequency' => $validated['payment_frequency'] ?: 'Weekly',
                    'effective_date' => $effDate,
                    'effective_on_first_load' => false,
                    'is_active' => true,
                    'notes' => $validated['reason'],
                ]);
            }

            AuditLog::record('driver', $driver->id, 'Vehicle Changed', "{$prevVehicleUid} → {$vehicle->vehicle_uid} ({$validated['assignment_type']}): {$validated['reason']}");
            PortalNotification::notifyDriver($driver->id, 'Vehicle Assigned', "You have been assigned to {$vehicle->year} {$vehicle->make} {$vehicle->model} ({$vehicle->vehicle_uid}).", 'info');
        });

        return back()->with('success', "Driver assigned to {$vehicle->vehicle_type} ({$vehicle->vehicle_uid}).");
    }

    public function unassignVehicle(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $prevUid = $driver->currentVehicle?->vehicle_uid ?? 'Vehicle';

        DriverVehicleAssignment::where('driver_id', $driver->id)
            ->whereNull('unassigned_at')
            ->update([
                'unassigned_at' => now(),
                'reason' => $validated['reason'] ?: 'Unassigned by admin',
            ]);

        $driver->update(['current_vehicle_id' => null]);
        AuditLog::record('driver', $driver->id, 'Vehicle Unassigned', "Unassigned from {$prevUid}");

        return back()->with('success', 'Driver unassigned from vehicle. Assignment history preserved.');
    }

    /**
     * Save effective-dated Driver Payment Agreement with Payment Rate History (never changes completed settlements).
     */
    public function storePaymentSetup(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'vehicle_type' => ['nullable', 'string', 'max:50'],
            'payment_method' => ['required', Rule::in(array_keys(DriverPaymentSetup::PAYMENT_METHODS))],
            'rate_amount' => ['required', 'numeric', 'min:0'],
            'payment_frequency' => ['required', 'string', 'max:30'],
            'effective_date' => ['nullable', 'date'],
            'change_reason' => ['nullable', 'string', 'max:500'],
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

        $effDate = $validated['effective_date'] ?: now()->toDateString();
        $prevActive = DriverPaymentSetup::where('driver_id', $driver->id)->where('is_active', true)->latest()->first();
        $prevRate = $prevActive ? (float) $prevActive->rate_amount : null;
        $newRate = (float) $validated['rate_amount'];
        $changeType = $prevRate === null ? 'Initial' : ($newRate > $prevRate ? 'Increase' : ($newRate < $prevRate ? 'Decrease' : 'No Change'));

        DriverPaymentSetup::where('driver_id', $driver->id)
            ->where('is_active', true)
            ->update([
                'is_active' => false,
                'effective_end_date' => $effDate,
            ]);

        DriverPaymentSetup::create([
            'driver_id' => $driver->id,
            'vehicle_id' => $driver->current_vehicle_id,
            'vehicle_type' => ($validated['vehicle_type'] ?? null) ?: $driver->currentVehicle?->vehicle_type,
            'payment_method' => $validated['payment_method'],
            'rate_amount' => $newRate,
            'previous_rate' => $prevRate,
            'change_type' => $changeType,
            'change_reason' => ($validated['change_reason'] ?? null) ?: (($validated['notes'] ?? null) ?: 'Updated Payment Agreement'),
            'updated_by' => $request->user()?->id,
            'payment_frequency' => $validated['payment_frequency'],
            'effective_date' => $effDate,
            'effective_on_first_load' => empty($validated['effective_date']),
            'agreement_file_name' => $agreementMeta['file_name'] ?? null,
            'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
            'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
            'agreement_local_path' => $agreementMeta['local_path'] ?? null,
            'is_active' => true,
            'notes' => $validated['notes'] ?? $validated['change_reason'] ?? null,
        ]);

        $rateDiff = $prevRate !== null ? "{$prevRate} → {$newRate} ({$changeType})" : "Set to {$newRate}";
        AuditLog::record('driver', $driver->id, 'Payment Rate Updated', "{$rateDiff} effective {$effDate}. Completed settlements unchanged.");
        PortalNotification::notifyDriver($driver->id, 'Payment Rate Updated', "Your payment agreement was updated ({$rateDiff}) effective {$effDate}.", 'payment');

        return back()->with('success', 'Effective-dated driver payment setup saved. Previous rate history and completed settlements preserved.');
    }

    /**
     * Assign/record a Load for this driver with strict overlap & availability protection.
     */
    public function storeLoad(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'trailer_id' => ['nullable', 'exists:trailers,id'],
            'dispatcher_id' => ['nullable', 'exists:dispatchers,id'],
            'pickup_at' => ['required', 'date'],
            'pickup_location' => ['required', 'string', 'max:255'],
            'dropoff_at' => ['required', 'date', 'after:pickup_at'],
            'dropoff_location' => ['required', 'string', 'max:255'],
            'weight_lbs' => ['nullable', 'integer', 'min:0'],
            'net_miles' => ['nullable', 'numeric', 'min:0'],
            'load_price' => ['required', 'numeric', 'min:0'],
            'dry_run_amount' => ['nullable', 'numeric', 'min:0'],
            'status' => ['required', Rule::in(Load::STATUSES)],
            'payment_status' => ['nullable', Rule::in(Load::PAYMENT_STATUSES)],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $pickup = Carbon::parse($validated['pickup_at']);
        $dropoff = Carbon::parse($validated['dropoff_at']);

        // Overlap & availability guard (only for active/scheduled loads)
        if (! in_array($validated['status'], ['Cancelled', 'Completed'], true)) {
            $avail = $this->availabilityService->checkForLoad($driver, $pickup, $dropoff);
            if (! $avail['available']) {
                return back()->withErrors(['pickup_at' => implode(' ', $avail['errors'])]);
            }
        }

        $load = Load::create([
            ...$validated,
            'company_id' => $driver->company_id,
            'driver_id' => $driver->id,
            'vehicle_id' => ($validated['vehicle_id'] ?? null) ?: $driver->current_vehicle_id,
            'dry_run_amount' => $validated['dry_run_amount'] ?? 0,
            'payment_status' => ($validated['payment_status'] ?? null) ?: ($validated['status'] === 'Disputed' ? 'Disputed' : 'Unpaid'),
            'created_by' => $request->user()?->id,
        ]);

        if (in_array($load->status, ['Assigned', 'In Transit'], true)) {
            $driver->update(['availability_status' => 'On Load']);
        }

        AuditLog::record('driver', $driver->id, 'Load Recorded', "{$load->load_uid}: {$load->pickup_location} → {$load->dropoff_location} (\${$load->load_price}, {$load->status})");
        PortalNotification::notifyDriver($driver->id, "New Load {$load->load_uid}", "Pickup: {$load->pickup_location} → Drop-off: {$load->dropoff_location} (\${$load->load_price}).", 'load');

        return back()->with('success', "Load {$load->load_uid} recorded successfully.");
    }

    public function updateLoadStatus(Request $request, Load $load): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(Load::STATUSES)],
            'payment_status' => ['nullable', Rule::in(Load::PAYMENT_STATUSES)],
        ]);

        $load->update([
            'status' => $validated['status'],
            'payment_status' => $validated['payment_status'] ?? $load->payment_status,
        ]);

        if ($load->driver_id) {
            AuditLog::record('driver', $load->driver_id, 'Load Status Updated', "{$load->load_uid} marked {$load->status} (Payment: {$load->payment_status})");
        }

        return back()->with('success', "Load {$load->load_uid} updated to {$load->status}.");
    }

    /**
     * Admin records a driver expense, credit/reimbursement, or authorized deduction (with Google Drive receipt).
     */
    public function storeExpense(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'entry_type' => ['required', Rule::in(array_keys(DriverExpense::ENTRY_TYPES))],
            'category' => ['required', Rule::in(array_keys(DriverExpense::CATEGORIES))],
            'expense_date' => ['required', 'date'],
            'amount' => ['required', 'numeric', 'min:0'],
            'who_paid' => ['required', Rule::in(['Driver', 'Company', 'WFT'])],
            'location_label' => ['nullable', 'string', 'max:255'],
            'pickup_destination' => ['nullable', 'string', 'max:255'],
            'dropoff_destination' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'receipt_image' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $receiptMeta = null;
        if ($request->hasFile('receipt_image')) {
            $receiptMeta = $this->driveService->uploadFile(
                $request->file('receipt_image'),
                "Drivers/{$driver->driver_uid}/Receipts",
                $validated['category']
            );
        }

        DriverExpense::create([
            'driver_id' => $driver->id,
            'company_id' => $driver->company_id,
            'vehicle_id' => $driver->current_vehicle_id,
            'entry_type' => $validated['entry_type'],
            'category' => $validated['category'],
            'expense_date' => $validated['expense_date'],
            'amount' => $validated['amount'],
            'who_paid' => $validated['who_paid'],
            'location_label' => $validated['location_label'] ?? null,
            'pickup_destination' => $validated['pickup_destination'] ?? null,
            'dropoff_destination' => $validated['dropoff_destination'] ?? null,
            'receipt_file_name' => $receiptMeta['file_name'] ?? null,
            'receipt_google_drive_file_id' => $receiptMeta['google_drive_file_id'] ?? null,
            'receipt_google_drive_url' => $receiptMeta['google_drive_url'] ?? null,
            'status' => 'Approved',
            'notes' => $validated['notes'] ?? null,
            'created_by' => $request->user()?->id,
        ]);

        AuditLog::record('driver', $driver->id, 'Financial Entry Logged', ucfirst($validated['entry_type']).": {$validated['category']} (\${$validated['amount']})");

        return back()->with('success', 'Expense / credit / deduction recorded.');
    }

    public function replyMessage(Request $request, Driver $driver): RedirectResponse
    {
        $validated = $request->validate([
            'subject' => ['nullable', 'string', 'max:255'],
            'body' => ['nullable', 'required_without:attachment', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,doc,docx,xls,xlsx,jpg,jpeg,png,webp,txt', 'max:10240'],
        ]);

        $attachmentMeta = null;
        if ($request->hasFile('attachment')) {
            $attachmentMeta = $this->driveService->uploadFile(
                $request->file('attachment'),
                "Drivers/{$driver->driver_uid}/Inbox",
                'inbox_admin'
            );
        }

        $bodyText = trim((string) ($validated['body'] ?? ''));
        if ($bodyText === '' && $attachmentMeta) {
            $bodyText = "Attached file: {$attachmentMeta['file_name']}";
        }

        PortalMessage::create([
            'driver_id' => $driver->id,
            'sender_user_id' => $request->user()->id,
            'sender_role' => $request->user()->role ?? 'admin',
            'subject' => ($validated['subject'] ?? null) ?: 'Message from WFT Office',
            'body' => $bodyText,
            'attachment_file_name' => $attachmentMeta['file_name'] ?? null,
            'attachment_mime_type' => $attachmentMeta['mime_type'] ?? null,
            'attachment_file_size' => $attachmentMeta['file_size'] ?? null,
            'attachment_google_drive_file_id' => $attachmentMeta['google_drive_file_id'] ?? null,
            'attachment_google_drive_url' => $attachmentMeta['google_drive_url'] ?? null,
        ]);

        PortalNotification::notifyDriver($driver->id, 'New Message from WFT Office', Str::limit($bodyText, 120), 'message');

        return back()->with('success', 'Message sent to driver inbox.');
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
            ['driver_id' => $driver->id, 'document_type' => $validated['document_type']],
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
        AuditLog::record('driver', $driver->id, 'Document Uploaded', Driver::ALL_DOCUMENT_TYPES[$validated['document_type']].' uploaded to Google Drive.');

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
        AuditLog::record('driver', $driver->id, 'Document Reviewed', Driver::ALL_DOCUMENT_TYPES[$document->document_type]." marked {$validated['status']}.");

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

        AuditLog::record('driver', $driver->id, 'Upload Link Sent', "Secure upload link sent to {$validated['recipient_email']}.");

        return back()
            ->with('success', "Secure upload link created for {$validated['recipient_email']}.")
            ->with('generatedUploadLink', $url);
    }
}
