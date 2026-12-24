<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\Trailer;
use App\Models\TrailerFinancialRecord;
use App\Models\Vehicle;
use App\Models\VehicleFinancialRecord;
use App\Services\VehicleRegistrationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class VehicleController extends Controller
{
    public function __construct(private VehicleRegistrationService $vehicleService) {}

    public function index(): Response
    {
        $vehicles = Vehicle::with([
            'company:id,company_uid,legal_name,is_wft_company',
            'activeDriver:id,driver_uid,current_vehicle_id,full_legal_name',
            'activeFinancialRecord',
            'trailers.activeFinancialRecord',
        ])->latest()->get();

        $trailers = Trailer::with([
            'company:id,company_uid,legal_name',
            'vehicle:id,vehicle_uid,unit_number,vehicle_type',
            'activeFinancialRecord',
        ])->latest()->get();

        $companies = Company::orderBy('legal_name')->get(['id', 'company_uid', 'legal_name', 'is_wft_company']);

        return Inertia::render('Admin/Vehicles/Index', [
            'vehicles' => $vehicles,
            'trailers' => $trailers,
            'companies' => $companies,
            'vehicleTypes' => Vehicle::VEHICLE_TYPES,
            'truckOwnershipTypes' => Vehicle::OWNERSHIP_TYPES,
            'trailerOwnershipTypes' => Trailer::OWNERSHIP_TYPES,
            'vehicleStatuses' => Vehicle::STATUSES,
            'flashSuccess' => session('success'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'company_id' => ['nullable', 'exists:companies,id'],
            'ownership_scope' => ['required', Rule::in(['wft_owned', 'customer_owned'])],
            'under_wft_authority' => ['nullable', 'boolean'],
            'unit_number' => ['nullable', 'string', 'max:50'],
            'vehicle_type' => ['required', Rule::in(Vehicle::VEHICLE_TYPES)],
            'year' => ['required', 'integer', 'min:1980', 'max:2035'],
            'make' => ['required', 'string', 'max:80'],
            'model' => ['required', 'string', 'max:80'],
            'vin' => ['required', 'string', 'max:50', 'unique:vehicles,vin'],
            'license_plate' => ['required', 'string', 'max:40'],
            'registration_state' => ['required', 'string', 'max:20'],
            'status' => ['required', Rule::in(Vehicle::STATUSES)],
            'ownership_type' => ['required', Rule::in(Vehicle::OWNERSHIP_TYPES)],
            'wft_manages_payment' => ['nullable', 'boolean'],
            'financial' => ['nullable', 'array'],
            'has_trailer' => ['nullable', 'boolean'],
            'trailer' => ['nullable', 'array'],
        ]);

        $companyId = $validated['company_id'] ?? null;
        if (! $companyId && $validated['ownership_scope'] === 'wft_owned') {
            $companyId = Company::findOrCreateWftCompany($request->user()?->id)->id;
        }

        $res = $this->vehicleService->createVehicleWithOptionalTrailer(
            data: $validated,
            companyId: $companyId,
            createdBy: $request->user()?->id,
            ownershipScope: $validated['ownership_scope'],
            underWftAuthority: (bool) ($validated['under_wft_authority'] ?? ($validated['ownership_scope'] === 'wft_owned')),
            registrationStatus: 'Approved',
        );

        return redirect()
            ->route('admin.vehicles.show', $res['vehicle'])
            ->with('success', "Vehicle {$res['vehicle']->vehicle_uid} added successfully.");
    }

    public function show(Vehicle $vehicle): Response
    {
        $vehicle->load([
            'company:id,company_uid,legal_name,usdot_number,is_wft_company',
            'activeDriver:id,driver_uid,current_vehicle_id,full_legal_name,license_category,license_class',
            'financialRecords',
            'trailers.financialRecords',
            'assignments.driver:id,driver_uid,full_legal_name',
            'assignments.assignedByUser:id,name',
            'serviceAgreements',
            'expensePreferences',
            'dispatcherAssignments.dispatcher:id,dispatcher_uid,full_legal_name',
        ]);

        return Inertia::render('Admin/Vehicles/Show', [
            'vehicle' => $vehicle,
            'truckOwnershipTypes' => Vehicle::OWNERSHIP_TYPES,
            'trailerOwnershipTypes' => Trailer::OWNERSHIP_TYPES,
            'vehicleStatuses' => Vehicle::STATUSES,
            'flashSuccess' => session('success'),
        ]);
    }

    public function updateStatus(Request $request, Vehicle $vehicle): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(Vehicle::STATUSES)],
        ]);

        $vehicle->update(['status' => $validated['status']]);

        return back()->with('success', "Vehicle status updated to {$validated['status']}.");
    }

    public function storeFinancialRecord(Request $request, Vehicle $vehicle): RedirectResponse
    {
        $validated = $request->validate([
            'ownership_type' => ['required', Rule::in(VehicleFinancialRecord::OWNERSHIP_TYPES)],
            'lender_or_company' => ['required', 'string', 'max:255'],
            'payment_amount' => ['required', 'numeric', 'min:0'],
            'payment_frequency' => ['required', 'string', 'max:30'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
            'payment_due_date' => ['nullable', 'date'],
            'wft_managed' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        // Preserve history: close old active record without deleting it
        VehicleFinancialRecord::where('vehicle_id', $vehicle->id)
            ->where('is_active', true)
            ->update([
                'is_active' => false,
                'effective_to' => now()->toDateString(),
            ]);

        VehicleFinancialRecord::create([
            'vehicle_id' => $vehicle->id,
            'ownership_type' => $validated['ownership_type'],
            'lender_or_company' => $validated['lender_or_company'],
            'payment_amount' => $validated['payment_amount'],
            'payment_frequency' => $validated['payment_frequency'],
            'start_date' => $validated['start_date'] ?? null,
            'end_date' => $validated['end_date'] ?? null,
            'payment_due_date' => $validated['payment_due_date'] ?? null,
            'wft_managed' => $request->boolean('wft_managed'),
            'effective_from' => $validated['start_date'] ?: now()->toDateString(),
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
        ]);

        $vehicle->update([
            'ownership_type' => $validated['ownership_type'],
            'wft_manages_payment' => $request->boolean('wft_managed'),
        ]);

        return back()->with('success', 'New truck financial record saved. Previous financial history preserved.');
    }

    public function storeTrailer(Request $request, Vehicle $vehicle): RedirectResponse
    {
        if (! $vehicle->supportsTrailer()) {
            return back()->withErrors([
                'trailer' => 'Trailers can only be attached to Semi Trucks or Box Trucks.',
            ]);
        }

        $validated = $request->validate([
            'trailer_reference_id' => ['nullable', 'string', 'max:80'],
            'year' => ['nullable', 'integer', 'min:1980', 'max:2035'],
            'make' => ['nullable', 'string', 'max:80'],
            'model' => ['nullable', 'string', 'max:80'],
            'vin' => ['nullable', 'string', 'max:50'],
            'license_plate' => ['nullable', 'string', 'max:40'],
            'registration_state' => ['nullable', 'string', 'max:20'],
            'ownership_type' => ['required', Rule::in(Trailer::OWNERSHIP_TYPES)],
            'status' => ['nullable', Rule::in(Trailer::STATUSES)],
            'provider_name' => ['nullable', 'required_if:ownership_type,Provided by Another Company', 'string', 'max:255'],
            'provider_trailer_id' => ['nullable', 'required_if:ownership_type,Provided by Another Company', 'string', 'max:100'],
            'pickup_date' => ['nullable', 'date'],
            'return_date' => ['nullable', 'date'],
            'provider_reference_number' => ['nullable', 'string', 'max:100'],
            'pickup_return_notes' => ['nullable', 'string', 'max:1000'],
            'wft_manages_payment' => ['nullable', 'boolean'],
            'financial' => ['nullable', 'array'],
        ]);

        $trailer = $this->vehicleService->createTrailer(
            t: $validated,
            companyId: $vehicle->company_id,
            vehicleId: $vehicle->id,
            defaultOwnershipScope: $vehicle->ownership_scope ?: 'customer_owned',
        );

        return back()->with('success', "Trailer {$trailer->trailer_uid} added with independent ownership tracking.");
    }

    public function storeTrailerFinancialRecord(Request $request, Trailer $trailer): RedirectResponse
    {
        if ($trailer->is_external_provider || $trailer->ownership_type === 'Provided by Another Company') {
            return back()->withErrors([
                'financial' => 'Externally provided trailers cannot be recorded as WFT-owned assets or loans.',
            ]);
        }

        $validated = $request->validate([
            'ownership_type' => ['required', Rule::in(VehicleFinancialRecord::OWNERSHIP_TYPES)],
            'lender_or_company' => ['required', 'string', 'max:255'],
            'payment_amount' => ['required', 'numeric', 'min:0'],
            'payment_frequency' => ['required', 'string', 'max:30'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
            'payment_due_date' => ['nullable', 'date'],
            'wft_managed' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        TrailerFinancialRecord::where('trailer_id', $trailer->id)
            ->where('is_active', true)
            ->update([
                'is_active' => false,
                'effective_to' => now()->toDateString(),
            ]);

        TrailerFinancialRecord::create([
            'trailer_id' => $trailer->id,
            'ownership_type' => $validated['ownership_type'],
            'lender_or_company' => $validated['lender_or_company'],
            'payment_amount' => $validated['payment_amount'],
            'payment_frequency' => $validated['payment_frequency'],
            'start_date' => $validated['start_date'] ?? null,
            'end_date' => $validated['end_date'] ?? null,
            'payment_due_date' => $validated['payment_due_date'] ?? null,
            'wft_managed' => $request->boolean('wft_managed'),
            'effective_from' => $validated['start_date'] ?: now()->toDateString(),
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
        ]);

        $trailer->update([
            'ownership_type' => $validated['ownership_type'],
            'wft_manages_payment' => $request->boolean('wft_managed'),
        ]);

        return back()->with('success', "New trailer financial record saved for {$trailer->trailer_uid}. History preserved.");
    }
}
