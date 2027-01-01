<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\DispatcherPortalInvitationMail;
use App\Models\AuditLog;
use App\Models\AuthActivityLog;
use App\Models\Company;
use App\Models\Dispatcher;
use App\Models\DispatcherAccount;
use App\Models\DispatcherAssignment;
use App\Models\DispatcherPaymentAgreement;
use App\Models\Driver;
use App\Models\Vehicle;
use App\Services\GoogleDriveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DispatcherController extends Controller
{
    public function __construct(private GoogleDriveService $driveService) {}

    public function index(): Response
    {
        $dispatchers = Dispatcher::with([
            'company:id,company_uid,legal_name',
            'activePaymentAgreement',
            'portalAccount:id,dispatcher_id,username,email,is_suspended,must_change_password,last_login_at',
        ])
            ->withCount(['activeAssignments'])
            ->latest()
            ->get();

        return Inertia::render('Admin/Dispatchers/Index', [
            'dispatchers' => $dispatchers,
            'managementLevels' => Dispatcher::MANAGEMENT_LEVELS,
            'assignmentScopes' => Dispatcher::ASSIGNMENT_SCOPES,
            'paymentMethods' => DispatcherPaymentAgreement::PAYMENT_METHODS,
            'flashSuccess' => session('success'),
        ]);
    }

    public function show(Request $request, Dispatcher $dispatcher): Response
    {
        $dispatcher->load([
            'company:id,company_uid,legal_name',
            'portalAccount:id,dispatcher_id,username,email,is_suspended,suspended_at,must_change_password,invitation_sent_at,last_login_at,last_login_ip',
            'paymentAgreements.company:id,company_uid,legal_name',
            'paymentAgreements.vehicle:id,vehicle_uid,unit_number,vehicle_type',
            'paymentAgreements.updatedByUser:id,name',
            'assignments.company:id,company_uid,legal_name',
            'assignments.vehicle:id,vehicle_uid,unit_number,vehicle_type,year,make,model',
            'assignments.driver:id,driver_uid,full_legal_name',
            'assignments.assignedByUser:id,name',
        ]);

        $companies = Company::orderBy('legal_name')->get(['id', 'company_uid', 'legal_name']);
        $vehicles = Vehicle::with('company:id,company_uid,legal_name')
            ->orderBy('vehicle_uid')
            ->get(['id', 'vehicle_uid', 'company_id', 'unit_number', 'vehicle_type', 'year', 'make', 'model', 'status']);
        $drivers = Driver::orderBy('full_legal_name')->get(['id', 'driver_uid', 'company_id', 'full_legal_name']);

        $auditLogs = AuditLog::with('performer:id,name')
            ->where('auditable_type', 'dispatcher')
            ->where('auditable_id', $dispatcher->id)
            ->latest()
            ->take(50)
            ->get();

        $authLogs = $dispatcher->portalAccount
            ? AuthActivityLog::with('performer:id,name')
                ->where('dispatcher_account_id', $dispatcher->portalAccount->id)
                ->latest()
                ->take(30)
                ->get()
            : collect();

        return Inertia::render('Admin/Dispatchers/Show', [
            'dispatcher' => $dispatcher,
            'companies' => $companies,
            'vehicles' => $vehicles,
            'drivers' => $drivers,
            'managementLevels' => Dispatcher::MANAGEMENT_LEVELS,
            'assignmentScopes' => Dispatcher::ASSIGNMENT_SCOPES,
            'permissionOptions' => Dispatcher::PERMISSIONS,
            'paymentMethods' => DispatcherPaymentAgreement::PAYMENT_METHODS,
            'auditLogs' => $auditLogs,
            'authLogs' => $authLogs,
            'dispatcherLoginUrl' => route('dispatcher.login'),
            'suggestedUsername' => $dispatcher->portalAccount?->username ?? DispatcherAccount::generateDefaultUsername($dispatcher->full_legal_name),
            'canManagePermissions' => $request->user()?->isAdmin() ?? false,
            'flashSuccess' => session('success'),
            'dispatcherCredentials' => session('dispatcherCredentials'),
        ]);
    }

    /**
     * Edit Dispatcher Profile (matching Driver Profile: personal details + emergency contact + hire date).
     */
    public function update(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        $validated = $request->validate([
            'full_legal_name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:40'],
            'email' => ['required', 'email', 'max:255', Rule::unique('dispatchers', 'email')->ignore($dispatcher->id)],
            'address' => ['nullable', 'string', 'max:1000'],
            'hire_date' => ['nullable', 'date'],
            'emergency_contact_name' => ['nullable', 'string', 'max:255'],
            'emergency_contact_relationship' => ['nullable', 'string', 'max:80'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:40'],
        ]);

        $dispatcher->update($validated);
        if ($dispatcher->portalAccount) {
            $dispatcher->portalAccount->update([
                'email' => strtolower(trim($validated['email'])),
            ]);
        }

        AuditLog::record('dispatcher', $dispatcher->id, 'Profile Updated', "Updated dispatcher personal & emergency contact details.");

        return back()->with('success', 'Dispatcher profile updated.');
    }

    public function updatePermissions(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can modify dispatcher permissions.');

        $validated = $request->validate([
            'management_level' => ['required', Rule::in(array_keys(Dispatcher::MANAGEMENT_LEVELS))],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', Rule::in(array_keys(Dispatcher::PERMISSIONS))],
            'status' => ['required', Rule::in(['Active', 'Inactive', 'Suspended', 'Archived'])],
        ]);

        $permissions = array_values(array_unique($validated['permissions'] ?? []));

        $dispatcher->update([
            'management_level' => $validated['management_level'],
            'permissions' => $permissions,
            'status' => $validated['status'],
            'archived_at' => $validated['status'] === 'Archived' ? now() : null,
        ]);

        if ($dispatcher->user && ! $dispatcher->user->isAdmin()) {
            $dispatcher->user->update(['permissions' => $permissions]);
        }

        AuditLog::record('dispatcher', $dispatcher->id, 'Access Authorization Updated', "Level: {$validated['management_level']} | Permissions: ".count($permissions));

        return back()->with('success', 'Dispatcher permissions and access level updated.');
    }

    public function updateStatus(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'action' => ['required', Rule::in(['change_status', 'archive', 'restore'])],
            'status' => ['nullable', Rule::in(['Active', 'Inactive', 'Suspended', 'Archived'])],
        ]);

        if ($validated['action'] === 'archive') {
            $dispatcher->update(['status' => 'Archived', 'archived_at' => now()]);
            if ($dispatcher->portalAccount) {
                $dispatcher->portalAccount->update(['is_suspended' => true, 'suspended_at' => now()]);
            }
            AuditLog::record('dispatcher', $dispatcher->id, 'Profile Archived', 'Dispatcher archived; history preserved.');

            return back()->with('success', 'Dispatcher profile archived and restorable.');
        }

        if ($validated['action'] === 'restore') {
            $dispatcher->update(['status' => 'Active', 'archived_at' => null]);
            if ($dispatcher->portalAccount) {
                $dispatcher->portalAccount->update(['is_suspended' => false, 'suspended_at' => null]);
            }
            AuditLog::record('dispatcher', $dispatcher->id, 'Profile Restored', 'Archived dispatcher restored to Active.');

            return back()->with('success', 'Dispatcher restored to Active.');
        }

        $newStatus = $validated['status'] ?: 'Active';
        $dispatcher->update(['status' => $newStatus, 'archived_at' => $newStatus === 'Archived' ? now() : null]);
        AuditLog::record('dispatcher', $dispatcher->id, 'Status Updated', "Status set to {$newStatus}.");

        return back()->with('success', "Dispatcher status updated to {$newStatus}.");
    }

    public function destroy(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);
        if ($dispatcher->portalAccount) {
            $dispatcher->portalAccount->update(['is_suspended' => true, 'suspended_at' => now()]);
        }
        AuditLog::record('dispatcher', $dispatcher->id, 'Profile Deleted', "Dispatcher {$dispatcher->dispatcher_uid} soft-deleted.");
        $dispatcher->delete();

        return redirect()->route('admin.dispatchers.index')->with('success', "Dispatcher {$dispatcher->dispatcher_uid} deleted.");
    }

    public function storePaymentAgreement(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        $validated = $request->validate([
            'company_id' => ['nullable', 'exists:companies,id'],
            'vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'payment_method' => ['required', Rule::in(array_keys(DispatcherPaymentAgreement::PAYMENT_METHODS))],
            'rate_amount' => ['required', 'numeric', 'min:0'],
            'payment_frequency' => ['required', 'string', 'max:30'],
            'effective_date' => ['required', 'date'],
            'change_reason' => ['nullable', 'string', 'max:500'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'agreement_file' => ['nullable', 'file', 'mimes:pdf,doc,docx,jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $agreementMeta = null;
        if ($request->hasFile('agreement_file')) {
            $agreementMeta = $this->driveService->uploadFile(
                $request->file('agreement_file'),
                "Dispatchers/{$dispatcher->dispatcher_uid}/Agreements",
                'dispatcher_agreement'
            );
        }

        $prevActive = DispatcherPaymentAgreement::where('dispatcher_id', $dispatcher->id)->where('is_active', true)->latest()->first();
        $prevRate = $prevActive ? (float) $prevActive->rate_amount : null;
        $newRate = (float) $validated['rate_amount'];
        $changeType = $prevRate === null ? 'Initial' : ($newRate > $prevRate ? 'Increase' : ($newRate < $prevRate ? 'Decrease' : 'No Change'));

        DispatcherPaymentAgreement::where('dispatcher_id', $dispatcher->id)
            ->where('is_active', true)
            ->update([
                'is_active' => false,
                'effective_end_date' => $validated['effective_date'],
            ]);

        DispatcherPaymentAgreement::create([
            'dispatcher_id' => $dispatcher->id,
            'company_id' => $validated['company_id'] ?? $dispatcher->company_id,
            'vehicle_id' => $validated['vehicle_id'] ?? null,
            'payment_method' => $validated['payment_method'],
            'rate_amount' => $newRate,
            'previous_rate' => $prevRate,
            'change_type' => $changeType,
            'change_reason' => ($validated['change_reason'] ?? null) ?: (($validated['notes'] ?? null) ?: 'Updated Agreement'),
            'updated_by' => $request->user()?->id,
            'payment_frequency' => $validated['payment_frequency'],
            'effective_date' => $validated['effective_date'],
            'agreement_file_name' => $agreementMeta['file_name'] ?? null,
            'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
            'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
            'is_active' => true,
            'notes' => $validated['notes'] ?? $validated['change_reason'] ?? null,
            'created_by' => $request->user()?->id,
        ]);

        $diff = $prevRate !== null ? "{$prevRate} → {$newRate} ({$changeType})" : "Set to {$newRate}";
        AuditLog::record('dispatcher', $dispatcher->id, 'Payment Rate Updated', "{$diff} effective {$validated['effective_date']}.");

        return back()->with('success', 'New effective-dated dispatcher payment agreement saved. Previous rates preserved.');
    }

    public function storeAssignment(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        $validated = $request->validate([
            'company_id' => ['nullable', 'exists:companies,id'],
            'vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'driver_id' => ['nullable', 'exists:drivers,id'],
            'assignment_scope' => ['required', Rule::in(array_keys(Dispatcher::ASSIGNMENT_SCOPES))],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        DispatcherAssignment::create([
            'dispatcher_id' => $dispatcher->id,
            'company_id' => $validated['company_id'] ?? $dispatcher->company_id,
            'vehicle_id' => $validated['vehicle_id'] ?? null,
            'driver_id' => $validated['driver_id'] ?? null,
            'assignment_scope' => $validated['assignment_scope'],
            'assigned_at' => now(),
            'reason' => $validated['reason'] ?: 'Assigned by Admin',
            'assigned_by' => $request->user()?->id,
        ]);

        AuditLog::record('dispatcher', $dispatcher->id, 'Assignment Added', "Scope: {$validated['assignment_scope']}");

        return back()->with('success', 'Dispatcher assignment added. Historical assignments are preserved.');
    }

    public function endAssignment(Request $request, Dispatcher $dispatcher, DispatcherAssignment $assignment): RedirectResponse
    {
        abort_unless($assignment->dispatcher_id === $dispatcher->id, 404);

        $assignment->update([
            'unassigned_at' => now(),
            'reason' => trim(($assignment->reason ? $assignment->reason.' | ' : '').($request->input('reason') ?: 'Ended by Admin')),
        ]);

        AuditLog::record('dispatcher', $dispatcher->id, 'Assignment Ended', "Assignment #{$assignment->id} ended; history retained.");

        return back()->with('success', 'Assignment ended. Historical record preserved.');
    }

    /**
     * Dedicated Dispatcher Portal Account Management (`dispatcher_accounts` table — completely separate from Admin `users`).
     * Exact same workflow as Driver Portal Access: auto First+LastInitial username, email invitation,
     * resend invitation, reset username/password, numbers-only temporary password (forced change on first login), or suspend/reactivate.
     */
    public function manageAccount(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can manage dispatcher login accounts.');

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

        $email = strtolower(trim($dispatcher->email));
        $account = $dispatcher->portalAccount;

        // Validate unique username strictly within `dispatcher_accounts`
        if (! empty($validated['username'])) {
            $dup = DispatcherAccount::where('username', $validated['username'])
                ->when($account, fn ($q) => $q->where('id', '!=', $account->id))
                ->exists();
            if ($dup) {
                return back()->withErrors(['username' => 'This dispatcher username is already taken.']);
            }
        }

        if ($validated['action'] === 'suspend') {
            if (! $account) {
                return back()->withErrors(['account' => 'Dispatcher does not have a portal account yet.']);
            }
            $account->update(['is_suspended' => true, 'suspended_at' => now()]);
            AuthActivityLog::logEvent(null, $account->username, 'account_suspended', 'Dispatcher portal access suspended by Admin', null, null, $account->id);
            AuditLog::record('dispatcher', $dispatcher->id, 'Dispatcher Login Suspended', 'Dedicated dispatcher portal login suspended by Admin.');

            return back()->with('success', 'Dispatcher portal login deactivated/suspended.');
        }

        if ($validated['action'] === 'reactivate') {
            if (! $account) {
                return back()->withErrors(['account' => 'Dispatcher does not have a portal account yet.']);
            }
            $account->update(['is_suspended' => false, 'suspended_at' => null]);
            AuthActivityLog::logEvent(null, $account->username, 'account_reactivated', 'Dispatcher portal access reactivated by Admin', null, null, $account->id);
            AuditLog::record('dispatcher', $dispatcher->id, 'Dispatcher Login Reactivated', 'Dedicated dispatcher portal login reactivated by Admin.');

            return back()->with('success', 'Dispatcher portal login reactivated.');
        }

        $isNewAccount = ! $account;
        $defaultUsername = ($validated['username'] ?? null) ?: ($account?->username ?: DispatcherAccount::generateDefaultUsername($dispatcher->full_legal_name, $account?->id));
        $isTemp = $validated['action'] === 'temp_password'
            || $validated['action'] === 'resend_invite'
            || ($isNewAccount && empty($validated['password']));

        $plainPasswordToShare = null;
        if ($isNewAccount || $isTemp || ! empty($validated['password'])) {
            $plainPasswordToShare = ! empty($validated['password'])
                ? $validated['password']
                : DispatcherAccount::generateNumericTempPassword(8);
        }

        if ($isNewAccount) {
            $account = DispatcherAccount::create([
                'dispatcher_id' => $dispatcher->id,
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
            'resend_invite' => 'Dispatcher Portal Invitation (Resent)',
            default => $isNewAccount ? 'Dispatcher Portal Invitation' : 'Dispatcher Portal Credentials Updated',
        };

        $loginUrl = route('dispatcher.login');
        $emailSent = false;
        if ($request->boolean('send_email', true)) {
            try {
                Mail::to($email)->send(new DispatcherPortalInvitationMail(
                    dispatcher: $dispatcher,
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

        AuthActivityLog::logEvent(null, $account->username, $eventType, "{$actionLabel} (Email to {$email})", null, null, $account->id);
        AuditLog::record('dispatcher', $dispatcher->id, $actionLabel, "Dispatcher Username: {$account->username} | Email: {$email}");

        $msg = $emailSent
            ? "{$actionLabel} emailed to {$email} (Username: {$account->username})."
            : "{$actionLabel} saved for {$account->username} ({$email}). Share the credentials below with the dispatcher.";

        return back()
            ->with('success', $msg)
            ->with('dispatcherCredentials', [
                'username' => $account->username,
                'email' => $email,
                'password' => $plainPasswordToShare,
                'must_change_password' => (bool) $account->must_change_password,
                'login_url' => $loginUrl,
                'email_sent' => $emailSent,
            ]);
    }
}
