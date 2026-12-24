<?php

namespace App\Services;

use App\Models\Driver;
use App\Models\Vehicle;
use Carbon\Carbon;

class DriverQualificationService
{
    /**
     * Validate whether a driver is legally qualified to operate a given vehicle.
     *
     * @return array{qualified: bool, errors: array<int, string>}
     */
    public function check(Driver $driver, Vehicle $vehicle): array
    {
        $errors = [];

        // 1. Check license expiration
        if ($driver->license_expires_at && Carbon::parse($driver->license_expires_at)->isPast()) {
            $errors[] = "Driver's license expired on {$driver->license_expires_at->format('Y-m-d')}.";
        }

        // 2. Check medical card expiration for CDL drivers
        if ($driver->license_category === 'CDL' && $driver->medical_card_expires_at && Carbon::parse($driver->medical_card_expires_at)->isPast()) {
            $errors[] = "Driver's DOT medical certificate expired on {$driver->medical_card_expires_at->format('Y-m-d')}.";
        }

        // 3. Semi-Truck strict CDL rule: A regular U.S. Driver License must NEVER be accepted for a semi-truck.
        if ($vehicle->vehicle_type === 'Semi Truck' || $vehicle->requires_cdl) {
            if ($driver->license_category !== 'CDL') {
                $errors[] = "A regular U.S. Driver License cannot be assigned to a {$vehicle->vehicle_type}. A valid CDL (Class A) is required.";
            } elseif ($vehicle->vehicle_type === 'Semi Truck' && $driver->license_class !== 'Class A') {
                $errors[] = "A Semi Truck assignment requires a CDL Class A license (driver currently holds {$driver->license_class}).";
            } elseif ($vehicle->required_license_class && ! $this->classSatisfies($driver->license_class, $vehicle->required_license_class)) {
                $errors[] = "This vehicle requires {$vehicle->required_license_class} (driver holds {$driver->license_class}).";
            }
        }

        // 4. Required endorsements check
        $requiredEndorsements = $vehicle->required_endorsements ?? [];
        $driverEndorsements = $driver->endorsements ?? [];
        if (! empty($requiredEndorsements)) {
            $missing = array_values(array_diff($requiredEndorsements, $driverEndorsements));
            if (! empty($missing)) {
                $errors[] = 'Driver is missing required endorsement(s): '.implode(', ', $missing).'.';
            }
        }

        // 5. Restrictions check (e.g., Intrastate only / Automatic only warning if applicable)
        if (! empty($driver->restrictions) && stripos($driver->restrictions, 'suspended') !== false) {
            $errors[] = "Driver license has an active restriction preventing assignment: {$driver->restrictions}.";
        }

        return [
            'qualified' => empty($errors),
            'errors' => $errors,
        ];
    }

    /**
     * Check raw form attributes (before driver is persisted) against a vehicle.
     *
     * @return array{qualified: bool, errors: array<int, string>}
     */
    public function checkAttributes(array $driverData, Vehicle $vehicle): array
    {
        $temp = new Driver([
            'license_category' => $driverData['license_category'] ?? 'Driver License',
            'license_class' => $driverData['license_class'] ?? 'Regular',
            'endorsements' => $driverData['endorsements'] ?? [],
            'restrictions' => $driverData['restrictions'] ?? null,
            'license_expires_at' => $driverData['license_expires_at'] ?? null,
            'medical_card_expires_at' => $driverData['medical_card_expires_at'] ?? null,
        ]);

        return $this->check($temp, $vehicle);
    }

    private function classSatisfies(?string $driverClass, string $requiredClass): bool
    {
        $rank = [
            'Class A' => 3,
            'Class B' => 2,
            'Class C' => 1,
            'Regular' => 0,
        ];

        $driverRank = $rank[$driverClass ?? 'Regular'] ?? 0;
        $reqRank = $rank[$requiredClass] ?? 0;

        return $driverRank >= $reqRank;
    }
}
