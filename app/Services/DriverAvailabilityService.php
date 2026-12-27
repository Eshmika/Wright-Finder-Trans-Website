<?php

namespace App\Services;

use App\Models\Driver;
use App\Models\Load;
use Carbon\Carbon;

class DriverAvailabilityService
{
    /**
     * Check whether a driver is available for a vehicle or load assignment,
     * preventing overlapping loads or assignments when driver is unavailable.
     *
     * @return array{available: bool, errors: array<int, string>}
     */
    public function checkForLoad(Driver $driver, Carbon $pickupAt, Carbon $dropoffAt, ?int $excludeLoadId = null): array
    {
        $errors = [];

        if (! $driver->isAvailableForAssignment()) {
            $errors[] = "Driver {$driver->full_legal_name} is currently {$driver->availability_status} (Status: {$driver->status}) and cannot be assigned.";
        }

        // Check overlapping active loads for this driver
        $overlap = Load::where('driver_id', $driver->id)
            ->when($excludeLoadId, fn ($q) => $q->where('id', '!=', $excludeLoadId))
            ->whereNotIn('status', ['Cancelled', 'Completed'])
            ->where(function ($q) use ($pickupAt, $dropoffAt) {
                $q->where('pickup_at', '<', $dropoffAt)
                    ->where('dropoff_at', '>', $pickupAt);
            })
            ->first();

        if ($overlap) {
            $errors[] = "Overlapping load conflict: Driver is already assigned to {$overlap->load_uid} ({$overlap->pickup_at?->format('m/d/Y H:i')} – {$overlap->dropoff_at?->format('m/d/Y H:i')}).";
        }

        return [
            'available' => empty($errors),
            'errors' => $errors,
        ];
    }

    /**
     * Check whether a driver can be assigned to a vehicle (availability check).
     *
     * @return array{available: bool, errors: array<int, string>}
     */
    public function checkForVehicleAssignment(Driver $driver): array
    {
        $errors = [];

        if (! $driver->isAvailableForAssignment()) {
            $errors[] = "Driver {$driver->full_legal_name} is currently {$driver->availability_status} (Profile Status: {$driver->status}) and cannot be assigned to a vehicle until set to Available.";
        }

        return [
            'available' => empty($errors),
            'errors' => $errors,
        ];
    }
}
