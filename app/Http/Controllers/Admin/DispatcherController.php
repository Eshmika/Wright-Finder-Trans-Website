<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\AuthActivityLog;
use App\Models\Company;
use App\Models\Dispatcher;
use App\Models\DispatcherAssignment;
use App\Models\DispatcherPaymentAgreement;
use App\Models\Driver;
use App\Models\User;
use App\Models\Vehicle;
use App\Services\GoogleDriveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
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
            'user:id,username,email,is_suspended,last_login_at',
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
            'user:id,name,username,email,role,permissions,is_suspended,suspended_at,must_change_password,last_login_at,last_login_ip',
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

        $authLogs = $dispatcher->user_id
            ? AuthActivityLog::with('performer:id,name')
                ->where('user_id', $dispatcher->user_id)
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
            'canManagePermissions' => $request->user()?->isAdmin() ?? false,
            'flashSuccess' => session('success'),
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
        if ($dispatcher->user) {
            $dispatcher->user->update([
                'name' => $validated['full_legal_name'],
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
            if ($dispatcher->user && ! $dispatcher->user->isAdmin()) {
                $dispatcher->user->update(['is_suspended' => true, 'suspended_at' => now()]);
            }
            AuditLog::record('dispatcher', $dispatcher->id, 'Profile Archived', 'Dispatcher archived; history preserved.');

            return back()->with('success', 'Dispatcher profile archived and restorable.');
        }

        if ($validated['action'] === 'restore') {
            $dispatcher->update(['status' => 'Active', 'archived_at' => null]);
            if ($dispatcher->user) {
                $dispatcher->user->update(['is_suspended' => false, 'suspended_at' => null]);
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
        if ($dispatcher->user && ! $dispatcher->user->isAdmin()) {
            $dispatcher->user->update(['is_suspended' => true, 'suspended_at' => now()]);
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
     * Create portal login account, set/reset username & password, issue temporary password, or suspend/reactivate (Admin only).
     */
    public function manageAccount(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can manage dispatcher login accounts.');

        $validated = $request->validate([
            'action' => ['nullable', Rule::in(['create_or_update', 'temp_password', 'suspend', 'reactivate'])],
            'username' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/'],
            'password' => ['nullable', 'string', 'min:8', 'max:100'],
        ]);

        $action = $validated['action'] ?? 'create_or_update';
        $email = strtolower(trim($dispatcher->email));
        $user = $dispatcher->user;

        if ($action === 'suspend' && $user && ! $user->isAdmin()) {
            $user->update(['is_suspended' => true, 'suspended_at' => now()]);
            AuthActivityLog::logEvent($user->id, $user->username ?: $user->email, 'account_suspended', 'Dispatcher login suspended by Admin');
            AuditLog::record('dispatcher', $dispatcher->id, 'Login Suspended', 'Portal login suspended.');

            return back()->with('success', 'Dispatcher portal login suspended.');
        }

        if ($action === 'reactivate' && $user) {
            $user->update(['is_suspended' => false, 'suspended_at' => null]);
            AuthActivityLog::logEvent($user->id, $user->username ?: $user->email, 'account_reactivated', 'Dispatcher login reactivated by Admin');
            AuditLog::record('dispatcher', $dispatcher->id, 'Login Reactivated', 'Portal login reactivated.');

            return back()->with('success', 'Dispatcher portal login reactivated.');
        }

        $isTemp = $action === 'temp_password';
        $rawPassword = ! empty($validated['password'])
            ? $validated['password']
            : Str::password(10, true, true, false, false);

        $defaultUsername = $validated['username'] ?: ($user?->username ?: Str::slug($dispatcher->full_legal_name, '.').'.'.strtolower(Str::substr($dispatcher->dispatcher_uid, -4)));

        if ($user) {
            $updates = [
                'email' => $email,
                'role' => $user->isAdmin() ? 'admin' : 'dispatcher',
                'permissions' => $dispatcher->permissions ?? [],
                'email_verified_at' => $user->email_verified_at ?? now(),
            ];
            if (! empty($validated['username'])) {
                $updates['username'] = $validated['username'];
            }
            if ($isTemp || ! empty($validated['password'])) {
                $updates['password'] = $rawPassword;
                $updates['must_change_password'] = $isTemp;
            }
            $user->update($updates);
        } else {
            $existingUser = User::where('email', $email)->first();
            if ($existingUser) {
                $existingUser->update([
                    'username' => $existingUser->username ?: $defaultUsername,
                    'password' => $rawPassword,
                    'role' => $existingUser->isAdmin() ? 'admin' : 'dispatcher',
                    'permissions' => $dispatcher->permissions ?? [],
                    'must_change_password' => $isTemp,
                    'email_verified_at' => $existingUser->email_verified_at ?? now(),
                ]);
                $dispatcher->update(['user_id' => $existingUser->id]);
                $user = $existingUser;
            } else {
                $user = User::create([
                    'name' => $dispatcher->full_legal_name,
                    'username' => $defaultUsername,
                    'email' => $email,
                    'password' => $rawPassword,
                    'role' => 'dispatcher',
                    'permissions' => $dispatcher->permissions ?? [],
                    'must_change_password' => $isTemp,
                    'email_verified_at' => now(),
                ]);
                $dispatcher->update(['user_id' => $user->id]);
            }
        }

        AuthActivityLog::logEvent($user->id, $user->username ?: $user->email, $isTemp ? 'temp_password_issued' : 'password_reset', "Dispatcher login updated ({$action})");
        AuditLog::record('dispatcher', $dispatcher->id, 'Portal Login Updated', "Username: {$user->username} | Action: {$action}");

        $msg = $isTemp
            ? "Temporary password issued for {$user->username} ({$email}): {$rawPassword} — must be changed on first login at /login."
            : "Dispatcher login ready for {$user->username} ({$email}).".(! empty($validated['password']) ? " Password updated." : '');

        return back()->with('success', $msg);
    }
}
