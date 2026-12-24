<?php

namespace App\Services;

use App\Models\CompanyExpensePreference;
use App\Models\CompanyServiceAgreement;
use App\Models\Dispatcher;
use App\Models\DispatcherAssignment;
use App\Models\DispatcherPaymentAgreement;
use App\Models\Trailer;
use App\Models\Vehicle;
use Illuminate\Http\Request;

class PaymentOptionsService
{
    public function __construct(private GoogleDriveService $driveService) {}

    /**
     * Save strictly separated WFT service fees, fleet payment management flags,
     * per-expense management preferences, payment methods/billing, and optional dispatcher assignment.
     *
     * @param  array<string, mixed>  $paymentData
     * @param  array<int, Vehicle>  $createdVehicles
     * @param  array<int, Trailer>  $createdTrailers
     * @return bool Whether meaningful payment options were configured
     */
    public function persistPaymentOptions(
        Request $request,
        array $paymentData,
        ?int $companyId,
        ?int $primaryVehicleId,
        array $createdVehicles,
        array $createdTrailers,
        string $driveSubFolder,
        ?int $userId,
    ): bool {
        $hasPaymentSetup = false;

        // A. Company Payments to WFT (Dispatching Service, Business Management Service, or Both)
        $dispatchingEnabled = filter_var($paymentData['dispatching_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $businessMgmtEnabled = filter_var($paymentData['business_mgmt_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $serviceSelection = 'none';
        if ($dispatchingEnabled && $businessMgmtEnabled) {
            $serviceSelection = 'both';
        } elseif ($dispatchingEnabled) {
            $serviceSelection = 'dispatching_only';
        } elseif ($businessMgmtEnabled) {
            $serviceSelection = 'business_management_only';
        }

        $paymentMethods = array_values(array_filter((array) ($paymentData['payment_methods'] ?? [])));
        $additionalServices = array_values(array_filter((array) ($paymentData['additional_services'] ?? [])));

        $agreementMeta = null;
        if ($request->hasFile('payment_options.agreement_file')) {
            $agreementMeta = $this->driveService->uploadFile(
                $request->file('payment_options.agreement_file'),
                "{$driveSubFolder}/Agreements",
                'wft_service_agreement'
            );
        }

        if ($serviceSelection !== 'none' || ! empty($paymentMethods) || ! empty($additionalServices) || $agreementMeta) {
            $hasPaymentSetup = true;

            CompanyServiceAgreement::create([
                'company_id' => $companyId,
                'vehicle_id' => $primaryVehicleId,
                'service_selection' => $serviceSelection,
                'dispatching_enabled' => $dispatchingEnabled,
                'dispatching_pricing_type' => $dispatchingEnabled ? ($paymentData['dispatching_pricing_type'] ?? 'percentage') : null,
                'dispatching_rate_amount' => $dispatchingEnabled && is_numeric($paymentData['dispatching_rate_amount'] ?? null)
                    ? (float) $paymentData['dispatching_rate_amount']
                    : null,
                'dispatching_billing_frequency' => $dispatchingEnabled ? ($paymentData['dispatching_billing_frequency'] ?? 'Weekly') : null,
                'dispatching_due_date_mode' => $dispatchingEnabled ? ($paymentData['dispatching_due_date_mode'] ?? 'first_load') : null,
                'dispatching_invoice_due_date' => $dispatchingEnabled && ($paymentData['dispatching_due_date_mode'] ?? '') === 'set_now' && ! empty($paymentData['dispatching_invoice_due_date'])
                    ? $paymentData['dispatching_invoice_due_date']
                    : null,

                'business_mgmt_enabled' => $businessMgmtEnabled,
                'business_mgmt_pricing_type' => $businessMgmtEnabled ? ($paymentData['business_mgmt_pricing_type'] ?? 'flat_fee') : null,
                'business_mgmt_rate_amount' => $businessMgmtEnabled && is_numeric($paymentData['business_mgmt_rate_amount'] ?? null)
                    ? (float) $paymentData['business_mgmt_rate_amount']
                    : null,
                'business_mgmt_billing_frequency' => $businessMgmtEnabled ? ($paymentData['business_mgmt_billing_frequency'] ?? 'Monthly') : null,
                'business_mgmt_due_date_mode' => $businessMgmtEnabled ? ($paymentData['business_mgmt_due_date_mode'] ?? 'first_load') : null,
                'business_mgmt_invoice_due_date' => $businessMgmtEnabled && ($paymentData['business_mgmt_due_date_mode'] ?? '') === 'set_now' && ! empty($paymentData['business_mgmt_invoice_due_date'])
                    ? $paymentData['business_mgmt_invoice_due_date']
                    : null,

                'additional_services' => $additionalServices,
                'other_services_notes' => $paymentData['other_services_notes'] ?? null,
                'payment_methods' => $paymentMethods,
                'billing_frequency' => $paymentData['billing_frequency'] ?? null,
                'billing_due_date_mode' => $paymentData['billing_due_date_mode'] ?? 'first_load',
                'billing_invoice_due_date' => ($paymentData['billing_due_date_mode'] ?? '') === 'set_now' && ! empty($paymentData['billing_invoice_due_date'])
                    ? $paymentData['billing_invoice_due_date']
                    : null,
                'billing_contact' => $paymentData['billing_contact'] ?? null,
                'agreement_file_name' => $agreementMeta['file_name'] ?? null,
                'agreement_google_drive_file_id' => $agreementMeta['google_drive_file_id'] ?? null,
                'agreement_google_drive_url' => $agreementMeta['google_drive_url'] ?? null,
                'effective_date' => now()->toDateString(),
                'is_active' => true,
                'created_by' => $userId,
            ]);
        }

        // B. Fleet Management: reuse truck & trailer financial records already entered in Vehicle Registration
        $managedVehicleIndices = array_map('intval', (array) ($paymentData['managed_vehicle_indices'] ?? []));
        foreach ($managedVehicleIndices as $idx) {
            if (isset($createdVehicles[$idx])) {
                $veh = $createdVehicles[$idx];
                if (in_array($veh->ownership_type, ['Financed', 'Leased', 'Rented'], true)) {
                    $veh->update(['wft_manages_payment' => true]);
                    $veh->financialRecords()->where('is_active', true)->update(['wft_managed' => true]);
                    $hasPaymentSetup = true;
                }
            }
        }

        $managedTrailerIndices = array_map('intval', (array) ($paymentData['managed_trailer_indices'] ?? []));
        foreach ($managedTrailerIndices as $idx) {
            if (isset($createdTrailers[$idx])) {
                $tr = $createdTrailers[$idx];
                // Never manage payments for externally provided trailers (e.g., Amazon)
                if (! $tr->is_external_provider && in_array($tr->ownership_type, ['Financed', 'Leased', 'Rented'], true)) {
                    $tr->update(['wft_manages_payment' => true]);
                    $tr->financialRecords()->where('is_active', true)->update(['wft_managed' => true]);
                    $hasPaymentSetup = true;
                }
            }
        }

        // C. Expense Management: each selected expense has its own frequency and payment due date
        $expenses = (array) ($paymentData['expenses'] ?? []);
        foreach ($expenses as $expenseType => $cfg) {
            if (! array_key_exists($expenseType, CompanyExpensePreference::EXPENSE_TYPES)) {
                continue;
            }
            $enabled = filter_var($cfg['enabled'] ?? false, FILTER_VALIDATE_BOOLEAN);
            if (! $enabled) {
                continue;
            }
            $hasPaymentSetup = true;
            $dueMode = $cfg['due_date_mode'] ?? (! empty($cfg['payment_due_date']) ? 'set_now' : 'first_load');
            CompanyExpensePreference::create([
                'company_id' => $companyId,
                'vehicle_id' => $primaryVehicleId,
                'expense_type' => $expenseType,
                'wft_managed' => true,
                'payment_frequency' => $cfg['payment_frequency'] ?: 'Weekly',
                'due_date_mode' => $dueMode,
                'payment_due_date' => $dueMode === 'set_now' && ! empty($cfg['payment_due_date'])
                    ? $cfg['payment_due_date']
                    : null,
                'is_active' => true,
                'notes' => $cfg['notes'] ?? null,
            ]);
        }

        // G. Dispatcher Assignment (strictly separate from driver payments!)
        $dispatcherMode = $paymentData['dispatcher_mode'] ?? 'later';
        if ($dispatcherMode === 'now' && ! empty($paymentData['dispatcher_id'])) {
            $dispatcher = Dispatcher::find($paymentData['dispatcher_id']);
            if ($dispatcher) {
                $hasPaymentSetup = true;
                $assignedVehicleIndex = $paymentData['dispatcher_vehicle_index'] ?? null;
                $assignedVehicle = ($assignedVehicleIndex !== null && $assignedVehicleIndex !== '' && isset($createdVehicles[(int) $assignedVehicleIndex]))
                    ? $createdVehicles[(int) $assignedVehicleIndex]
                    : ($createdVehicles[0] ?? null);

                DispatcherAssignment::create([
                    'dispatcher_id' => $dispatcher->id,
                    'company_id' => $companyId,
                    'vehicle_id' => $assignedVehicle?->id,
                    'assignment_scope' => $assignedVehicle ? 'specific_vehicles' : 'entire_company_fleet',
                    'assigned_at' => now(),
                    'reason' => 'Assigned during initial registration',
                    'assigned_by' => $userId,
                ]);

                if (! empty($paymentData['dispatcher_payment_method']) && is_numeric($paymentData['dispatcher_rate_amount'] ?? null)) {
                    $dispAgreementMeta = null;
                    if ($request->hasFile('payment_options.dispatcher_agreement_file')) {
                        $dispAgreementMeta = $this->driveService->uploadFile(
                            $request->file('payment_options.dispatcher_agreement_file'),
                            "Dispatchers/{$dispatcher->dispatcher_uid}/Agreements",
                            'dispatcher_agreement'
                        );
                    }

                    DispatcherPaymentAgreement::create([
                        'dispatcher_id' => $dispatcher->id,
                        'company_id' => $companyId,
                        'vehicle_id' => $assignedVehicle?->id,
                        'payment_method' => $paymentData['dispatcher_payment_method'],
                        'rate_amount' => (float) $paymentData['dispatcher_rate_amount'],
                        'payment_frequency' => $paymentData['dispatcher_payment_frequency'] ?: 'Weekly',
                        'effective_date' => ! empty($paymentData['dispatcher_effective_date'])
                            ? $paymentData['dispatcher_effective_date']
                            : now()->toDateString(),
                        'agreement_file_name' => $dispAgreementMeta['file_name'] ?? null,
                        'agreement_google_drive_file_id' => $dispAgreementMeta['google_drive_file_id'] ?? null,
                        'agreement_google_drive_url' => $dispAgreementMeta['google_drive_url'] ?? null,
                        'is_active' => true,
                        'created_by' => $userId,
                    ]);
                }
            }
        }

        return $hasPaymentSetup;
    }
}
