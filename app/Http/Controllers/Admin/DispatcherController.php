<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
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
            'user:id,name,email,role,permissions',
            'paymentAgreements.company:id,company_uid,legal_name',
            'paymentAgreements.vehicle:id,vehicle_uid,unit_number,vehicle_type',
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

        return Inertia::render('Admin/Dispatchers/Show', [
            'dispatcher' => $dispatcher,
            'companies' => $companies,
            'vehicles' => $vehicles,
            'drivers' => $drivers,
            'managementLevels' => Dispatcher::MANAGEMENT_LEVELS,
            'assignmentScopes' => Dispatcher::ASSIGNMENT_SCOPES,
            'permissionOptions' => Dispatcher::PERMISSIONS,
            'paymentMethods' => DispatcherPaymentAgreement::PAYMENT_METHODS,
            'canManagePermissions' => $request->user()?->isAdmin() ?? false,
            'flashSuccess' => session('success'),
        ]);
    }

    public function updatePermissions(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can modify dispatcher permissions.');

        $validated = $request->validate([
            'management_level' => ['required', Rule::in(array_keys(Dispatcher::MANAGEMENT_LEVELS))],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', Rule::in(array_keys(Dispatcher::PERMISSIONS))],
            'status' => ['required', Rule::in(['Active', 'Inactive'])],
        ]);

        $permissions = array_values(array_unique($validated['permissions'] ?? []));

        $dispatcher->update([
            'management_level' => $validated['management_level'],
            'permissions' => $permissions,
            'status' => $validated['status'],
        ]);

        if ($dispatcher->user && ! $dispatcher->user->isAdmin()) {
            $dispatcher->user->update([
                'permissions' => $permissions,
            ]);
        }

        return back()->with('success', 'Dispatcher permissions and access level updated.');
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

        // Effective-dated history: never delete or recalculate completed settlements!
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
            'rate_amount' => $validated['rate_amount'],
            'payment_frequency' => $validated['payment_frequency'],
            'effective_date' => $validated['effective_date'],
            'agreement_file_name' => $agreementMeta['file_name'] ?? null,
            'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
            'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
            'created_by' => $request->user()?->id,
        ]);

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

        return back()->with('success', 'Dispatcher assignment added. Historical assignments are preserved.');
    }

    public function endAssignment(Request $request, Dispatcher $dispatcher, DispatcherAssignment $assignment): RedirectResponse
    {
        abort_unless($assignment->dispatcher_id === $dispatcher->id, 404);

        // Historical rule: never delete old assignments — stamp unassigned_at instead
        $assignment->update([
            'unassigned_at' => now(),
            'reason' => trim(($assignment->reason ? $assignment->reason.' | ' : '').($request->input('reason') ?: 'Ended by Admin')),
        ]);

        return back()->with('success', 'Assignment ended. Historical record preserved.');
    }

    /**
     * Create a portal login account for a dispatcher or reset their password (Admin only).
     */
    public function manageAccount(Request $request, Dispatcher $dispatcher): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can manage dispatcher login accounts.');

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'max:100'],
        ]);

        $email = strtolower(trim($dispatcher->email));

        if ($dispatcher->user) {
            $dispatcher->user->update([
                'email' => $email,
                'password' => $validated['password'],
                'role' => $dispatcher->user->isAdmin() ? 'admin' : 'dispatcher',
                'permissions' => $dispatcher->permissions ?? [],
                'email_verified_at' => $dispatcher->user->email_verified_at ?? now(),
            ]);

            return back()->with('success', "Dispatcher login password updated for {$email}. They can now sign in at /login.");
        }

        $existingUser = User::where('email', $email)->first();
        if ($existingUser) {
            $existingUser->update([
                'password' => $validated['password'],
                'role' => $existingUser->isAdmin() ? 'admin' : 'dispatcher',
                'permissions' => $dispatcher->permissions ?? [],
                'email_verified_at' => $existingUser->email_verified_at ?? now(),
            ]);
            $dispatcher->update(['user_id' => $existingUser->id]);
        } else {
            $newUser = User::create([
                'name' => $dispatcher->full_legal_name,
                'email' => $email,
                'password' => $validated['password'],
                'role' => 'dispatcher',
                'permissions' => $dispatcher->permissions ?? [],
                'email_verified_at' => now(),
            ]);
            $dispatcher->update(['user_id' => $newUser->id]);
        }

        return back()->with('success', "Dispatcher portal login account created for {$email}. They can now sign in at /login.");
    }
}
