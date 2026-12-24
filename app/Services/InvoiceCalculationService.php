<?php

namespace App\Services;

use App\Models\Company;
use App\Models\CompanyServiceAgreement;
use App\Models\Dispatcher;
use App\Models\DispatcherPaymentAgreement;
use App\Models\Driver;
use App\Models\DriverExpense;
use App\Models\Invoice;
use App\Models\Load;
use App\Models\Vehicle;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class InvoiceCalculationService
{
    /**
     * Return the default WFT pay week: Monday 00:01 AM to Sunday 00:00 (Midnight).
     *
     * @return array{period_start_date: string, period_end_date: string, invoice_date: string, payment_due_date: string}
     */
    public function defaultWeeklyPeriod(?Carbon $reference = null): array
    {
        $now = ($reference ?? now())->copy();
        // Start of week = Monday (00:01 AM), End of week = Sunday (00:00 Midnight)
        $monday = $now->copy()->startOfWeek(Carbon::MONDAY);
        $sunday = $monday->copy()->addDays(6);

        return [
            'period_start_date' => $monday->toDateString(),
            'period_end_date' => $sunday->toDateString(),
            'invoice_date' => $sunday->copy()->addDay()->toDateString(),
            'payment_due_date' => $sunday->copy()->addDays(3)->toDateString(),
        ];
    }

    /**
     * Automatically detect which of the 3 operating arrangements applies based on
     * driver profile, vehicle ownership scope, carrier authority, and company record.
     */
    public function detectOperatingArrangement(Driver $driver, ?Vehicle $vehicle = null, ?Company $company = null): string
    {
        $vehicle = $vehicle ?? $driver->currentVehicle;
        $company = $company ?? $driver->company ?? $vehicle?->company;

        // Arrangement 2: Owner-operator uses their own vehicle under WFT authority
        if ($driver->is_owner_operator) {
            return 'owner_operator_wft_authority';
        }
        if ($vehicle && $vehicle->ownership_scope === 'customer_owned' && $vehicle->under_wft_authority) {
            return 'owner_operator_wft_authority';
        }

        // Arrangement 1: WFT owns the vehicle and employs/assigns the driver
        if ($vehicle && $vehicle->ownership_scope === 'wft_owned') {
            return 'wft_owned_company_driver';
        }
        if ($company && $company->is_wft_company) {
            return 'wft_owned_company_driver';
        }

        // Arrangement 3: Another trucking company operates under its own authority
        if ($company && ! $company->is_wft_company) {
            return 'external_carrier_own_authority';
        }

        // Fallback when no external company is linked yet
        return 'wft_owned_company_driver';
    }

    /**
     * Build immutable carrier branding snapshot according to the operating arrangement.
     * NEVER auto-displays WFT as carrier for Arrangement #3 (external trucking company).
     *
     * @return array<string, mixed>
     */
    public function buildCarrierSnapshot(string $arrangement, Driver $driver, ?Company $company = null): array
    {
        if ($arrangement === 'external_carrier_own_authority' && $company && ! $company->is_wft_company) {
            return [
                'is_wft' => false,
                'legal_name' => $company->legal_name,
                'dba_name' => $company->dba_name,
                'address' => $company->address,
                'phone' => $company->phone,
                'email' => $company->email,
                'usdot_number' => $company->usdot_number,
                'mc_number' => $company->mc_number,
                'logo_url' => $company->logo_google_drive_url,
                'company_uid' => $company->company_uid,
            ];
        }

        $wft = Company::findOrCreateWftCompany();

        return [
            'is_wft' => true,
            'legal_name' => $wft->legal_name ?: 'Wright Finder Trans LLC',
            'dba_name' => $wft->dba_name ?: 'Wright Finder Trans',
            'address' => $wft->address ?: '4814 Horseman Dr NE, Roanoke, VA 24019',
            'phone' => $wft->phone ?: '(540) 555-0199',
            'email' => $wft->email ?: 'Contact@wrightfindertrans.com',
            'usdot_number' => $wft->usdot_number ?: 'WFT-CARRIER-001',
            'mc_number' => $wft->mc_number ?: 'WFT-MC-001',
            'logo_url' => '/storage/images/logo.webp',
            'company_uid' => $wft->company_uid,
        ];
    }

    /**
     * Generate and persist an immutable Invoice snapshot using STRICT GROSS-INCOME-FIRST calculations.
     * Driver and dispatcher payments are ALWAYS calculated from gross load income BEFORE deducting fuel or expenses.
     *
     * @param  array<string, mixed>  $params
     */
    public function generateInvoice(
        Driver $driver,
        array $params,
        ?int $createdBy = null,
    ): Invoice {
        $vehicle = ! empty($params['vehicle_id'])
            ? Vehicle::find($params['vehicle_id'])
            : $driver->currentVehicle;

        $company = ! empty($params['company_id'])
            ? Company::find($params['company_id'])
            : ($driver->company ?? $vehicle?->company);

        $arrangement = ! empty($params['operating_arrangement'])
            ? (string) $params['operating_arrangement']
            : $this->detectOperatingArrangement($driver, $vehicle, $company);

        $carrierSnapshot = $this->buildCarrierSnapshot($arrangement, $driver, $company);

        $vehicleOwnerLabel = match ($arrangement) {
            'wft_owned_company_driver' => 'Wright Finder Trans LLC',
            'owner_operator_wft_authority' => "Owner-Operator ({$driver->full_legal_name})",
            'external_carrier_own_authority' => $company?->legal_name ?: 'External Carrier Company',
            default => 'Wright Finder Trans LLC',
        };

        $periodStart = Carbon::parse($params['period_start_date'])->startOfDay();
        $periodEnd = Carbon::parse($params['period_end_date'])->endOfDay();

        // Collect billable loads (completed or explicitly selected) in the pay period
        /** @var Collection<int, Load> $loads */
        $loads = ! empty($params['load_ids'])
            ? Load::with(['vehicle', 'trailer'])->whereIn('id', $params['load_ids'])->orderBy('pickup_at')->get()
            : Load::with(['vehicle', 'trailer'])
                ->where('driver_id', $driver->id)
                ->whereNotIn('status', ['Cancelled'])
                ->whereBetween('pickup_at', [$periodStart, $periodEnd])
                ->orderBy('pickup_at')
                ->get();

        // Collect driver expenses, credits, deductions in period
        /** @var Collection<int, DriverExpense> $allExpenseRows */
        $allExpenseRows = DriverExpense::where('driver_id', $driver->id)
            ->where('status', '!=', 'Rejected')
            ->whereBetween('expense_date', [$periodStart->toDateString(), $periodEnd->toDateString()])
            ->orderBy('expense_date')
            ->get();

        // Determine active driver payment agreement (or explicit override for this invoice)
        $activeDriverPay = $driver->activePaymentSetup;
        $driverPayMethod = (string) ($params['driver_payment_method'] ?? $activeDriverPay?->payment_method ?? 'percentage_of_load');
        $driverRate = isset($params['driver_rate']) && $params['driver_rate'] !== ''
            ? (float) $params['driver_rate']
            : (float) ($activeDriverPay?->rate_amount ?? ($arrangement === 'owner_operator_wft_authority' ? 88 : 30));

        // Determine dispatcher & active dispatcher payment agreement (strictly separate!)
        $dispatcher = ! empty($params['dispatcher_id'])
            ? Dispatcher::with('activePaymentAgreement')->find($params['dispatcher_id'])
            : ($loads->first()?->dispatcher_id ? Dispatcher::with('activePaymentAgreement')->find($loads->first()->dispatcher_id) : null);

        $activeDispPay = $dispatcher?->activePaymentAgreement;
        $dispatcherPayMethod = (string) ($params['dispatcher_payment_method'] ?? $activeDispPay?->payment_method ?? 'percentage_of_load');
        $dispatcherRate = isset($params['dispatcher_rate']) && $params['dispatcher_rate'] !== ''
            ? (float) $params['dispatcher_rate']
            : (float) ($activeDispPay?->rate_amount ?? 0);

        // Determine WFT dispatching service fee from company or vehicle agreement
        $serviceAgreement = $company?->activeServiceAgreement
            ?? ($vehicle ? CompanyServiceAgreement::where('vehicle_id', $vehicle->id)->where('is_active', true)->latest()->first() : null);

        $wftDispatchPricingType = (string) ($params['wft_dispatching_pricing_type'] ?? $serviceAgreement?->dispatching_pricing_type ?? 'percentage');
        $wftDispatchRate = isset($params['wft_dispatching_rate']) && $params['wft_dispatching_rate'] !== ''
            ? (float) $params['wft_dispatching_rate']
            : (float) ($serviceAgreement?->dispatching_enabled ? ($serviceAgreement->dispatching_rate_amount ?? 0) : ($arrangement === 'owner_operator_wft_authority' ? 12 : 8));

        // 1. GROSS INCOME (before ANY fuel or expenses are deducted!)
        $grossIncome = round((float) $loads->sum('load_price'), 2);
        $totalDryRun = round((float) $loads->sum('dry_run_amount'), 2);
        $completedLoadsCount = max(1, $loads->count());

        // 2. DRIVER EARNINGS — strictly calculated from GROSS INCOME before expenses!
        $driverEarnings = match ($driverPayMethod) {
            'percentage_of_load' => round($grossIncome * ($driverRate / 100), 2),
            'fixed_weekly' => round($driverRate, 2),
            'per_load' => round($driverRate * $loads->count(), 2),
            'hourly' => round($driverRate * (float) ($params['total_hours'] ?? 40), 2),
            default => round($grossIncome * ($driverRate / 100), 2),
        };
        $driverEarnings = round($driverEarnings + $totalDryRun, 2);

        // 3. DISPATCHER EARNINGS — strictly calculated from GROSS INCOME before expenses!
        $dispatcherEarnings = 0.0;
        if ($dispatcherRate > 0) {
            $dispatcherEarnings = match ($dispatcherPayMethod) {
                'percentage_of_load' => round($grossIncome * ($dispatcherRate / 100), 2),
                'fixed_weekly' => round($dispatcherRate, 2),
                'per_load' => round($dispatcherRate * $loads->count(), 2),
                default => round($grossIncome * ($dispatcherRate / 100), 2),
            };
        }

        // 4. WFT EARNINGS & COMPANY CARRIER EARNINGS — strictly from GROSS INCOME!
        $wftDispatchFee = $wftDispatchPricingType === 'flat_fee'
            ? round($wftDispatchRate, 2)
            : round($grossIncome * ($wftDispatchRate / 100), 2);

        $companyCarrierPercent = 0.0;
        $companyEarnings = 0.0;
        $wftEarnings = 0.0;

        if ($arrangement === 'wft_owned_company_driver') {
            $companyCarrierPercent = $driverPayMethod === 'percentage_of_load' ? max(0, round(100 - $driverRate, 2)) : 0;
            $wftEarnings = max(0, round($grossIncome - $driverEarnings, 2));
            $companyEarnings = $wftEarnings;
        } elseif ($arrangement === 'owner_operator_wft_authority') {
            $companyCarrierPercent = $wftDispatchPricingType === 'percentage' ? $wftDispatchRate : 0;
            $wftEarnings = $wftDispatchFee;
            $companyEarnings = $wftDispatchFee;
        } else {
            // External carrier operates under its own authority: keep WFT dispatching fee SEPARATE from carrier earnings
            $companyCarrierPercent = isset($params['company_carrier_percent']) && $params['company_carrier_percent'] !== ''
                ? (float) $params['company_carrier_percent']
                : ($driverPayMethod === 'percentage_of_load' ? max(0, round(100 - $driverRate - ($wftDispatchPricingType === 'percentage' ? $wftDispatchRate : 0), 2)) : 0);
            $wftEarnings = $wftDispatchFee;
            $companyEarnings = max(0, round($grossIncome - $driverEarnings - $wftDispatchFee, 2));
        }

        // 5. SEPARATE EXPENSES, CREDITS, DEDUCTIONS & CASH ADVANCES
        $fuelRows = $allExpenseRows->filter(fn ($e) => $e->entry_type === 'expense' && $e->category === 'gas_fuel');
        $otherExpenseRows = $allExpenseRows->filter(fn ($e) => $e->entry_type === 'expense' && $e->category !== 'gas_fuel');
        $creditRows = $allExpenseRows->filter(fn ($e) => $e->entry_type === 'credit' || in_array($e->category, ['credit', 'detention'], true));
        $deductionRows = $allExpenseRows->filter(fn ($e) => in_array($e->entry_type, ['deduction', 'advance'], true) || $e->category === 'cash_advance');

        $totalFuelExpenses = round((float) $fuelRows->sum('amount'), 2);
        $totalOtherExpenses = round((float) $otherExpenseRows->sum('amount'), 2);
        $totalCredits = round((float) $creditRows->sum('amount'), 2);
        $totalDeductions = round((float) $deductionRows->sum('amount'), 2);
        $cashAdvances = round((float) $deductionRows->filter(fn ($e) => $e->entry_type === 'advance' || $e->category === 'cash_advance')->sum('amount'), 2);

        // Include manual credits / deductions passed during generation if any
        $manualCredits = (array) ($params['manual_credits'] ?? []);
        $manualDeductions = (array) ($params['manual_deductions'] ?? []);
        foreach ($manualCredits as $mc) {
            if (! empty($mc['amount']) && is_numeric($mc['amount'])) {
                $totalCredits = round($totalCredits + (float) $mc['amount'], 2);
            }
        }
        foreach ($manualDeductions as $md) {
            if (! empty($md['amount']) && is_numeric($md['amount'])) {
                $totalDeductions = round($totalDeductions + (float) $md['amount'], 2);
            }
        }

        // 6. FINAL DRIVER SETTLEMENT (Driver Gross-Based Earnings + Credits - Authorized Deductions)
        $finalDriverSettlement = round($driverEarnings + $totalCredits - $totalDeductions, 2);

        // Snapshot load line items (immutable!)
        $loadsSnapshot = $loads->map(function (Load $l) use ($driverPayMethod, $driverRate, $wftDispatchRate, $wftDispatchPricingType, $completedLoadsCount) {
            $gross = (float) $l->load_price;
            $perMile = ($l->net_miles && (float) $l->net_miles > 0) ? round($gross / (float) $l->net_miles, 2) : 0;
            $driverShare = match ($driverPayMethod) {
                'percentage_of_load' => round($gross * ($driverRate / 100), 2),
                'per_load' => round($driverRate, 2),
                'fixed_weekly' => round($driverRate / $completedLoadsCount, 2),
                default => round($gross * ($driverRate / 100), 2),
            };

            return [
                'load_id' => $l->id,
                'load_uid' => $l->load_uid,
                'pickup_at' => $l->pickup_at?->format('m/d/Y g:i A'),
                'pickup_location' => $l->pickup_location,
                'dropoff_at' => $l->dropoff_at?->format('m/d/Y g:i A'),
                'dropoff_location' => $l->dropoff_location,
                'truck_uid' => $l->vehicle?->unit_number ?: ($l->vehicle?->vehicle_uid ?? '—'),
                'trailer_uid' => $l->trailer?->trailer_reference_id ?: ($l->trailer?->trailer_uid ?? '—'),
                'weight_lbs' => $l->weight_lbs,
                'net_miles' => (float) ($l->net_miles ?? 0),
                'load_price' => $gross,
                'price_per_mile' => $perMile,
                'dispatching_rate_label' => $wftDispatchPricingType === 'flat_fee' ? '$'.$wftDispatchRate : $wftDispatchRate.'%',
                'driver_gross_pay' => round($driverShare + (float) $l->dry_run_amount, 2),
                'dry_run_amount' => (float) $l->dry_run_amount,
                'status' => $l->status,
            ];
        })->values()->all();

        $creditsSnapshot = $creditRows->map(fn ($c) => [
            'date' => $c->expense_date?->format('m/d/Y'),
            'description' => $c->notes ?: (DriverExpense::CATEGORIES[$c->category] ?? $c->category),
            'category' => DriverExpense::CATEGORIES[$c->category] ?? $c->category,
            'amount' => (float) $c->amount,
        ])->values()->all();
        foreach ($manualCredits as $mc) {
            if (! empty($mc['amount'])) {
                $creditsSnapshot[] = [
                    'date' => $mc['date'] ?? now()->format('m/d/Y'),
                    'description' => $mc['description'] ?? 'Credit / Reimbursement',
                    'category' => $mc['category'] ?? 'Credit',
                    'amount' => (float) $mc['amount'],
                ];
            }
        }

        $expensesSnapshot = $fuelRows->merge($otherExpenseRows)->map(fn ($e) => [
            'date' => $e->expense_date?->format('m/d/Y'),
            'amount' => (float) $e->amount,
            'location' => $e->location_label ?: ($e->pickup_destination ?: '—'),
            'category' => DriverExpense::CATEGORIES[$e->category] ?? $e->category,
            'who_paid' => $e->who_paid,
            'receipt_url' => $e->receipt_google_drive_url,
            'gps' => ($e->gps_latitude && $e->gps_longitude) ? "{$e->gps_latitude}, {$e->gps_longitude}" : null,
        ])->values()->all();

        $deductionsSnapshot = $deductionRows->map(fn ($d) => [
            'date' => $d->expense_date?->format('m/d/Y'),
            'description' => $d->notes ?: (DriverExpense::CATEGORIES[$d->category] ?? $d->category),
            'category' => DriverExpense::CATEGORIES[$d->category] ?? $d->category,
            'amount' => (float) $d->amount,
        ])->values()->all();
        foreach ($manualDeductions as $md) {
            if (! empty($md['amount'])) {
                $deductionsSnapshot[] = [
                    'date' => $md['date'] ?? now()->format('m/d/Y'),
                    'description' => $md['description'] ?? 'Authorized Deduction',
                    'category' => $md['category'] ?? 'Deduction',
                    'amount' => (float) $md['amount'],
                ];
            }
        }

        return Invoice::create([
            'operating_arrangement' => $arrangement,
            'company_id' => $company?->id,
            'driver_id' => $driver->id,
            'dispatcher_id' => $dispatcher?->id,
            'vehicle_id' => $vehicle?->id,
            'trailer_id' => $loads->first()?->trailer_id,
            'period_start_date' => $periodStart->toDateString(),
            'period_end_date' => $periodEnd->toDateString(),
            'period_start_time' => '00:01 AM',
            'period_end_time' => '00:00 (Midnight)',
            'invoice_date' => $params['invoice_date'] ?? now()->toDateString(),
            'payment_due_date' => $params['payment_due_date'] ?? now()->addDays(3)->toDateString(),
            'pay_date' => $params['pay_date'] ?? null,
            'starting_odometer' => ! empty($params['starting_odometer']) ? (int) $params['starting_odometer'] : null,
            'ending_odometer' => ! empty($params['ending_odometer']) ? (int) $params['ending_odometer'] : null,
            'carrier_snapshot' => $carrierSnapshot,
            'vehicle_owner_label' => $vehicleOwnerLabel,
            'driver_payment_method' => $driverPayMethod,
            'driver_rate' => $driverRate,
            'dispatcher_payment_method' => $dispatcherPayMethod,
            'dispatcher_rate' => $dispatcherRate,
            'wft_dispatching_pricing_type' => $wftDispatchPricingType,
            'wft_dispatching_rate' => $wftDispatchRate,
            'company_carrier_percent' => $companyCarrierPercent,
            'gross_income' => $grossIncome,
            'driver_earnings' => $driverEarnings,
            'dispatcher_earnings' => $dispatcherEarnings,
            'wft_earnings' => $wftEarnings,
            'company_earnings' => $companyEarnings,
            'total_fuel_expenses' => $totalFuelExpenses,
            'total_other_expenses' => $totalOtherExpenses,
            'total_credits' => $totalCredits,
            'total_deductions' => $totalDeductions,
            'cash_advances' => $cashAdvances,
            'final_driver_settlement' => $finalDriverSettlement,
            'loads_snapshot' => $loadsSnapshot,
            'credits_snapshot' => $creditsSnapshot,
            'expenses_snapshot' => $expensesSnapshot,
            'deductions_snapshot' => $deductionsSnapshot,
            'payment_status' => $params['payment_status'] ?? 'Unpaid',
            'payment_method' => $params['payment_method'] ?? null,
            'payment_reference' => $params['payment_reference'] ?? null,
            'is_finalized' => true,
            'notes' => $params['notes'] ?? null,
            'created_by' => $createdBy,
        ]);
    }
}
