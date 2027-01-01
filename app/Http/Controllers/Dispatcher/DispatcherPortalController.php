<?php

namespace App\Http\Controllers\Dispatcher;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\AuthActivityLog;
use App\Models\Dispatcher;
use App\Models\DispatcherAccount;
use App\Models\DispatcherPaymentAgreement;
use App\Models\Driver;
use App\Models\Load;
use App\Models\Vehicle;
use App\Services\DriverAvailabilityService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DispatcherPortalController extends Controller
{
    public function __construct(private DriverAvailabilityService $availabilityService) {}

    private function resolveOwnAccount(): DispatcherAccount
    {
        /** @var DispatcherAccount $account */
        $account = Auth::guard('dispatcher')->user();

        return $account;
    }

    private function resolveOwnDispatcher(): Dispatcher
    {
        return Dispatcher::findOrFail($this->resolveOwnAccount()->dispatcher_id);
    }

    /**
     * Dedicated Dispatcher Portal — strictly scoped to this dispatcher's assigned fleet, drivers,
     * loads, earnings, and Admin-authorized permissions.
     */
    public function index(): Response
    {
        $account = $this->resolveOwnAccount();
        $dispatcher = $this->resolveOwnDispatcher();
        $dispatcher->load([
            'company:id,company_uid,legal_name,usdot_number,mc_number',
            'activePaymentAgreement',
            'paymentAgreements.company:id,company_uid,legal_name',
            'paymentAgreements.vehicle:id,vehicle_uid,unit_number,vehicle_type',
            'activeAssignments.company:id,company_uid,legal_name',
            'activeAssignments.vehicle.trailers',
            'activeAssignments.vehicle.activeDriver:id,current_vehicle_id,driver_uid,full_legal_name,phone,availability_status',
            'activeAssignments.driver.currentVehicle:id,vehicle_uid,unit_number,vehicle_type',
        ]);

        // Collect assigned vehicles & drivers based on assignments + company scope
        $assignedVehicleIds = $dispatcher->activeAssignments->pluck('vehicle_id')->filter()->unique()->values();
        $assignedDriverIds = $dispatcher->activeAssignments->pluck('driver_id')->filter()->unique()->values();
        $assignedCompanyIds = $dispatcher->activeAssignments->pluck('company_id')
            ->push($dispatcher->company_id)
            ->filter()
            ->unique()
            ->values();

        $vehiclesQuery = Vehicle::with([
            'company:id,company_uid,legal_name',
            'activeDriver:id,current_vehicle_id,driver_uid,full_legal_name,phone,availability_status',
            'trailers',
        ]);

        if (in_array($dispatcher->assignment_scope, ['entire_company_fleet', 'full_company_management'], true) && $assignedCompanyIds->isNotEmpty()) {
            $vehiclesQuery->whereIn('company_id', $assignedCompanyIds);
        } elseif ($assignedVehicleIds->isNotEmpty()) {
            $vehiclesQuery->whereIn('id', $assignedVehicleIds);
        } else {
            $vehiclesQuery->whereRaw('1 = 0');
        }
        $assignedVehicles = $vehiclesQuery->orderBy('unit_number')->get();

        $driversQuery = Driver::with([
            'company:id,company_uid,legal_name',
            'currentVehicle:id,vehicle_uid,unit_number,vehicle_type',
        ])->whereNull('archived_at');

        if (in_array($dispatcher->assignment_scope, ['all_company_drivers', 'full_company_management', 'entire_company_fleet'], true) && $assignedCompanyIds->isNotEmpty()) {
            $driversQuery->whereIn('company_id', $assignedCompanyIds);
        } elseif ($assignedDriverIds->isNotEmpty() || $assignedVehicleIds->isNotEmpty()) {
            $driversQuery->where(function ($q) use ($assignedDriverIds, $assignedVehicleIds) {
                if ($assignedDriverIds->isNotEmpty()) {
                    $q->orWhereIn('id', $assignedDriverIds);
                }
                if ($assignedVehicleIds->isNotEmpty()) {
                    $q->orWhereIn('current_vehicle_id', $assignedVehicleIds);
                }
            });
        } else {
            $driversQuery->whereRaw('1 = 0');
        }
        $assignedDrivers = $driversQuery->orderBy('full_legal_name')->get();

        $loads = Load::with([
            'driver:id,driver_uid,full_legal_name',
            'vehicle:id,vehicle_uid,unit_number,vehicle_type',
        ])
            ->where(function ($q) use ($dispatcher, $assignedDriverIds, $assignedVehicleIds) {
                $q->where('dispatcher_id', $dispatcher->id);
                if ($assignedDriverIds->isNotEmpty()) {
                    $q->orWhereIn('driver_id', $assignedDriverIds);
                }
                if ($assignedVehicleIds->isNotEmpty()) {
                    $q->orWhereIn('vehicle_id', $assignedVehicleIds);
                }
            })
            ->latest('pickup_at')
            ->take(100)
            ->get();

        return Inertia::render('Dispatcher/Portal', [
            'dispatcher' => $dispatcher,
            'account' => [
                'username' => $account->username,
                'email' => $account->email,
                'last_login_at' => $account->last_login_at,
            ],
            'assignedVehicles' => $assignedVehicles,
            'assignedDrivers' => $assignedDrivers,
            'loads' => $loads,
            'loadStatuses' => Load::STATUSES,
            'permissionLabels' => Dispatcher::PERMISSIONS,
            'managementLevels' => Dispatcher::MANAGEMENT_LEVELS,
            'paymentMethods' => DispatcherPaymentAgreement::PAYMENT_METHODS,
            'flashSuccess' => session('success'),
        ]);
    }

    /**
     * Dispatcher updates own profile details EXCEPT Full Name and Company.
     */
    public function updateProfile(Request $request): RedirectResponse
    {
        $account = $this->resolveOwnAccount();
        $dispatcher = $this->resolveOwnDispatcher();

        $tenDigitPhoneRule = function (string $attribute, mixed $value, \Closure $fail) {
            if ($value === null || trim((string) $value) === '') {
                return;
            }
            $digits = preg_replace('/\D+/', '', (string) $value);
            if (strlen($digits) !== 10) {
                $fail('Phone number must contain exactly 10 digits.');
            }
        };

        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:40', $tenDigitPhoneRule],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('dispatchers', 'email')->ignore($dispatcher->id),
                Rule::unique('dispatcher_accounts', 'email')->ignore($account->id),
            ],
            'address' => ['nullable', 'string', 'max:1000'],
            'emergency_contact_name' => ['nullable', 'string', 'max:255'],
            'emergency_contact_relationship' => ['nullable', 'string', 'max:80'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],
        ]);

        $normalizedEmail = strtolower(trim($validated['email']));
        $validated['email'] = $normalizedEmail;

        $dispatcher->update($validated);
        if ($account->email !== $normalizedEmail) {
            $account->update(['email' => $normalizedEmail]);
        }

        AuditLog::record('dispatcher', $dispatcher->id, 'Dispatcher Updated Own Profile', "Dispatcher {$dispatcher->dispatcher_uid} updated own contact/emergency details.");

        return back()->with('success', 'Your dispatcher profile details have been updated.');
    }

    /**
     * Dispatcher resets their own username or password on their dedicated DispatcherAccount.
     */
    public function updateCredentials(Request $request): RedirectResponse
    {
        $account = $this->resolveOwnAccount();
        $dispatcher = $this->resolveOwnDispatcher();

        $validated = $request->validate([
            'username' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('dispatcher_accounts', 'username')->ignore($account->id)],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ]);

        $updates = [];
        if (! empty($validated['username']) && $validated['username'] !== $account->username) {
            $updates['username'] = $validated['username'];
            AuthActivityLog::logEvent(null, $validated['username'], 'username_updated', 'Dispatcher updated own username', null, null, $account->id);
        }
        if (! empty($validated['password'])) {
            $updates['password'] = $validated['password'];
            $updates['must_change_password'] = false;
            AuthActivityLog::logEvent(null, $account->username, 'password_changed', 'Dispatcher updated own password', null, null, $account->id);
        }

        if (! empty($updates)) {
            $account->update($updates);
            AuditLog::record('dispatcher', $dispatcher->id, 'Dispatcher Credentials Updated', 'Dispatcher updated portal username/password.');
        }

        return back()->with('success', 'Your Dispatcher Portal username / password has been updated.');
    }

    /**
     * Dispatcher creates a load (strictly gated by `manage_dispatch_operations` permission + driver overlap check).
     */
    public function storeLoad(Request $request): RedirectResponse
    {
        $dispatcher = $this->resolveOwnDispatcher();
        $perms = $dispatcher->permissions ?? [];
        abort_unless(in_array('manage_dispatch_operations', $perms, true), 403, 'You do not have permission to dispatch loads.');

        $validated = $request->validate([
            'driver_id' => ['required', 'exists:drivers,id'],
            'vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'pickup_at' => ['required', 'date'],
            'pickup_location' => ['required', 'string', 'max:255'],
            'dropoff_at' => ['required', 'date', 'after_or_equal:pickup_at'],
            'dropoff_location' => ['required', 'string', 'max:255'],
            'net_miles' => ['nullable', 'numeric', 'min:0'],
            'load_price' => ['required', 'numeric', 'min:0'],
            'status' => ['required', Rule::in(Load::STATUSES)],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $driver = Driver::findOrFail($validated['driver_id']);
        $avail = $this->availabilityService->checkForLoad($driver, $validated['pickup_at'], $validated['dropoff_at']);
        if (! $avail['available']) {
            return back()->withErrors(['pickup_at' => implode(' ', $avail['errors'])]);
        }

        $load = Load::create([
            'company_id' => $driver->company_id ?? $dispatcher->company_id,
            'driver_id' => $driver->id,
            'dispatcher_id' => $dispatcher->id,
            'vehicle_id' => ($validated['vehicle_id'] ?? null) ?: $driver->current_vehicle_id,
            'pickup_at' => $validated['pickup_at'],
            'pickup_location' => $validated['pickup_location'],
            'dropoff_at' => $validated['dropoff_at'],
            'dropoff_location' => $validated['dropoff_location'],
            'net_miles' => $validated['net_miles'] ?? null,
            'load_price' => $validated['load_price'],
            'status' => $validated['status'],
            'payment_status' => 'Unpaid',
            'notes' => $validated['notes'] ?? null,
        ]);

        AuditLog::record('dispatcher', $dispatcher->id, 'Load Dispatched', "Dispatched {$load->load_uid} for {$driver->full_legal_name} (\${$load->load_price}).");

        return back()->with('success', "Load {$load->load_uid} created successfully.");
    }

    public function updateLoadStatus(Request $request, Load $load): RedirectResponse
    {
        $dispatcher = $this->resolveOwnDispatcher();
        $perms = $dispatcher->permissions ?? [];
        abort_unless(in_array('manage_dispatch_operations', $perms, true), 403, 'You do not have permission to update load status.');

        $validated = $request->validate([
            'status' => ['required', Rule::in(Load::STATUSES)],
        ]);

        $load->update(['status' => $validated['status']]);

        return back()->with('success', "Load {$load->load_uid} updated to {$load->status}.");
    }
}
