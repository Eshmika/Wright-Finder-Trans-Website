<?php

namespace App\Services;

use App\Models\Trailer;
use App\Models\TrailerFinancialRecord;
use App\Models\Vehicle;
use App\Models\VehicleFinancialRecord;

class VehicleRegistrationService
{
    /**
     * Persist a vehicle with its independent truck financial record and optional trailer
     * (with completely independent trailer ownership/financials or external provider info).
     *
     * @param  array<string, mixed>  $data
     * @return array{vehicle: Vehicle, trailer: ?Trailer}
     */
    public function createVehicleWithOptionalTrailer(
        array $data,
        ?int $companyId,
        ?int $createdBy,
        string $ownershipScope = 'customer_owned',
        bool $underWftAuthority = false,
        string $registrationStatus = 'Pending Review',
    ): array {
        $vehicleType = (string) $data['vehicle_type'];
        $truckOwnership = (string) ($data['ownership_type'] ?? 'Owned (Paid Off)');
        $truckWftManaged = (bool) ($data['wft_manages_payment'] ?? false);

        $vehicle = Vehicle::create([
            'company_id' => $companyId,
            'unit_number' => $data['unit_number'] ?? null,
            'vehicle_type' => $vehicleType,
            'year' => (int) $data['year'],
            'make' => trim((string) $data['make']),
            'model' => trim((string) $data['model']),
            'vin' => strtoupper(trim((string) $data['vin'])),
            'license_plate' => strtoupper(trim((string) $data['license_plate'])),
            'registration_state' => strtoupper(trim((string) $data['registration_state'])),
            'requires_cdl' => $vehicleType === 'Semi Truck',
            'required_license_class' => $vehicleType === 'Semi Truck' ? 'Class A' : null,
            'required_endorsements' => $data['required_endorsements'] ?? null,
            'ownership_type' => $truckOwnership,
            'ownership_scope' => $ownershipScope,
            'under_wft_authority' => $underWftAuthority,
            'wft_manages_payment' => $truckWftManaged,
            'status' => $data['status'] ?? 'Active',
            'registration_status' => $registrationStatus,
            'created_by' => $createdBy,
        ]);

        // Truck financial details (ONLY for Financed, Leased, Rented — kept completely separate per truck)
        if (in_array($truckOwnership, ['Financed', 'Leased', 'Rented'], true)) {
            $fin = $data['financial'] ?? [];
            $lender = trim((string) ($fin['lender_or_company'] ?? ''));
            $amount = $fin['payment_amount'] ?? null;

            if ($lender !== '' || ($amount !== null && $amount !== '')) {
                VehicleFinancialRecord::create([
                    'vehicle_id' => $vehicle->id,
                    'ownership_type' => $truckOwnership,
                    'lender_or_company' => $lender ?: 'Unspecified Lender/Company',
                    'payment_amount' => is_numeric($amount) ? (float) $amount : 0,
                    'payment_frequency' => $fin['payment_frequency'] ?: 'Monthly',
                    'start_date' => ! empty($fin['start_date']) ? $fin['start_date'] : null,
                    'end_date' => ! empty($fin['end_date']) ? $fin['end_date'] : null,
                    'payment_due_date' => ! empty($fin['payment_due_date']) ? $fin['payment_due_date'] : null,
                    'wft_managed' => $truckWftManaged,
                    'effective_from' => ! empty($fin['start_date']) ? $fin['start_date'] : now()->toDateString(),
                    'is_active' => true,
                    'notes' => $fin['notes'] ?? null,
                ]);
            }
        }

        // Optional Trailer (ONLY for Semi Truck and Box Truck)
        $trailer = null;
        $hasTrailer = filter_var($data['has_trailer'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if ($hasTrailer && in_array($vehicleType, ['Semi Truck', 'Box Truck'], true) && ! empty($data['trailer']) && is_array($data['trailer'])) {
            $trailer = $this->createTrailer($data['trailer'], $companyId, $vehicle->id, $ownershipScope);
        }

        return [
            'vehicle' => $vehicle,
            'trailer' => $trailer,
        ];
    }

    /**
     * Create a separate Trailer record with its own unique WFT-TR-XXXXX ID and independent financial tracking.
     * Externally provided trailers (e.g., Amazon) are NEVER recorded as WFT-owned assets or loans.
     *
     * @param  array<string, mixed>  $t
     */
    public function createTrailer(
        array $t,
        ?int $companyId,
        ?int $vehicleId,
        string $defaultOwnershipScope = 'customer_owned',
    ): Trailer {
        $trailerOwnership = (string) ($t['ownership_type'] ?? 'Owned (Paid Off)');
        $isExternal = $trailerOwnership === 'Provided by Another Company';
        $trailerWftManaged = $isExternal ? false : (bool) ($t['wft_manages_payment'] ?? false);

        $trailer = Trailer::create([
            'company_id' => $companyId,
            'vehicle_id' => $vehicleId,
            'ownership_scope' => $isExternal ? 'external_provider' : $defaultOwnershipScope,
            'trailer_reference_id' => ! empty($t['trailer_reference_id']) ? trim((string) $t['trailer_reference_id']) : null,
            'year' => ! empty($t['year']) ? (int) $t['year'] : null,
            'make' => ! empty($t['make']) ? trim((string) $t['make']) : null,
            'model' => ! empty($t['model']) ? trim((string) $t['model']) : null,
            'vin' => ! empty($t['vin']) ? strtoupper(trim((string) $t['vin'])) : null,
            'license_plate' => ! empty($t['license_plate']) ? strtoupper(trim((string) $t['license_plate'])) : null,
            'registration_state' => ! empty($t['registration_state']) ? strtoupper(trim((string) $t['registration_state'])) : null,
            'ownership_type' => $trailerOwnership,
            'is_external_provider' => $isExternal,
            'provider_name' => $isExternal ? trim((string) ($t['provider_name'] ?? '')) : null,
            'provider_trailer_id' => $isExternal ? trim((string) ($t['provider_trailer_id'] ?? '')) : null,
            'pickup_date' => $isExternal && ! empty($t['pickup_date']) ? $t['pickup_date'] : null,
            'return_date' => $isExternal && ! empty($t['return_date']) ? $t['return_date'] : null,
            'provider_reference_number' => $isExternal ? trim((string) ($t['provider_reference_number'] ?? '')) : null,
            'pickup_return_notes' => $isExternal ? ($t['pickup_return_notes'] ?? null) : null,
            'wft_manages_payment' => $trailerWftManaged,
            'status' => $t['status'] ?? 'Active',
        ]);

        // NEVER create a loan/financial record for externally provided trailers (e.g., Amazon)
        if (! $isExternal && in_array($trailerOwnership, ['Financed', 'Leased', 'Rented'], true)) {
            $fin = $t['financial'] ?? [];
            $lender = trim((string) ($fin['lender_or_company'] ?? ''));
            $amount = $fin['payment_amount'] ?? null;

            if ($lender !== '' || ($amount !== null && $amount !== '')) {
                TrailerFinancialRecord::create([
                    'trailer_id' => $trailer->id,
                    'ownership_type' => $trailerOwnership,
                    'lender_or_company' => $lender ?: 'Unspecified Lender/Company',
                    'payment_amount' => is_numeric($amount) ? (float) $amount : 0,
                    'payment_frequency' => $fin['payment_frequency'] ?: 'Monthly',
                    'start_date' => ! empty($fin['start_date']) ? $fin['start_date'] : null,
                    'end_date' => ! empty($fin['end_date']) ? $fin['end_date'] : null,
                    'payment_due_date' => ! empty($fin['payment_due_date']) ? $fin['payment_due_date'] : null,
                    'wft_managed' => $trailerWftManaged,
                    'effective_from' => ! empty($fin['start_date']) ? $fin['start_date'] : now()->toDateString(),
                    'is_active' => true,
                    'notes' => $fin['notes'] ?? null,
                ]);
            }
        }

        return $trailer;
    }
}
