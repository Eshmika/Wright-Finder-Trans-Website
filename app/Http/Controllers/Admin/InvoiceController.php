<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Dispatcher;
use App\Models\Driver;
use App\Models\Invoice;
use App\Models\PortalNotification;
use App\Services\InvoiceCalculationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class InvoiceController extends Controller
{
    public function __construct(private InvoiceCalculationService $invoiceService) {}

    public function index(): Response
    {
        $invoices = Invoice::with([
            'driver:id,driver_uid,full_legal_name',
            'company:id,company_uid,legal_name',
            'vehicle:id,vehicle_uid,unit_number,vehicle_type',
        ])->latest('invoice_date')->get();

        $drivers = Driver::with(['company:id,legal_name,is_wft_company', 'currentVehicle:id,vehicle_uid,unit_number,ownership_scope,under_wft_authority', 'activePaymentSetup'])
            ->whereNull('archived_at')
            ->orderBy('full_legal_name')
            ->get();

        $dispatchers = Dispatcher::orderBy('full_legal_name')->get(['id', 'dispatcher_uid', 'full_legal_name']);

        return Inertia::render('Admin/Invoices/Index', [
            'invoices' => $invoices,
            'drivers' => $drivers,
            'dispatchers' => $dispatchers,
            'arrangements' => Invoice::ARRANGEMENTS,
            'paymentStatuses' => Invoice::PAYMENT_STATUSES,
            'defaultPayPeriod' => $this->invoiceService->defaultWeeklyPeriod(),
            'stats' => [
                'total' => $invoices->count(),
                'gross_total' => round((float) $invoices->sum('gross_income'), 2),
                'paid_count' => $invoices->where('payment_status', 'Paid')->count(),
                'unpaid_count' => $invoices->where('payment_status', 'Unpaid')->count(),
            ],
            'flashSuccess' => session('success'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'driver_id' => ['required', 'exists:drivers,id'],
            'dispatcher_id' => ['nullable', 'exists:dispatchers,id'],
            'vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'operating_arrangement' => ['nullable', Rule::in(array_keys(Invoice::ARRANGEMENTS))],
            'period_start_date' => ['required', 'date'],
            'period_end_date' => ['required', 'date', 'after_or_equal:period_start_date'],
            'invoice_date' => ['required', 'date'],
            'payment_due_date' => ['required', 'date'],
            'pay_date' => ['nullable', 'date'],
            'starting_odometer' => ['nullable', 'integer', 'min:0'],
            'ending_odometer' => ['nullable', 'integer', 'min:0'],
            'driver_payment_method' => ['nullable', 'string', 'max:40'],
            'driver_rate' => ['nullable', 'numeric', 'min:0'],
            'dispatcher_rate' => ['nullable', 'numeric', 'min:0'],
            'wft_dispatching_pricing_type' => ['nullable', Rule::in(['percentage', 'flat_fee'])],
            'wft_dispatching_rate' => ['nullable', 'numeric', 'min:0'],
            'payment_status' => ['nullable', Rule::in(Invoice::PAYMENT_STATUSES)],
            'payment_method' => ['nullable', 'string', 'max:50'],
            'payment_reference' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'manual_credits' => ['nullable', 'array'],
            'manual_deductions' => ['nullable', 'array'],
        ]);

        $driver = Driver::with(['company.activeServiceAgreement', 'currentVehicle', 'activePaymentSetup'])->findOrFail($validated['driver_id']);

        $invoice = $this->invoiceService->generateInvoice($driver, $validated, $request->user()?->id);

        AuditLog::record(
            'driver',
            $driver->id,
            'Invoice Generated',
            "Generated {$invoice->invoice_number} ({$invoice->operating_arrangement}) — Gross: \${$invoice->gross_income}, Driver Net: \${$invoice->final_driver_settlement}",
        );

        PortalNotification::notifyUser(
            $driver->user_id,
            "New Settlement Invoice {$invoice->invoice_number}",
            "Your pay period statement ({$invoice->period_start_date->format('m/d/Y')} – {$invoice->period_end_date->format('m/d/Y')}) is ready. Final settlement: \${$invoice->final_driver_settlement}.",
            'payment',
            route('driver.portal.invoices.show', $invoice->id),
        );

        return redirect()
            ->route('admin.invoices.show', $invoice)
            ->with('success', "Dynamic Invoice {$invoice->invoice_number} generated using strict gross-income calculations.");
    }

    public function show(Invoice $invoice): Response
    {
        $invoice->load([
            'driver:id,driver_uid,full_legal_name,address,phone,email,hire_date',
            'company:id,company_uid,legal_name,usdot_number,mc_number',
            'dispatcher:id,dispatcher_uid,full_legal_name',
            'vehicle:id,vehicle_uid,unit_number,vehicle_type,year,make,model,vin,license_plate',
            'trailer:id,trailer_uid,trailer_reference_id',
        ]);

        return Inertia::render('Admin/Invoices/Show', [
            'invoice' => $invoice,
            'arrangementLabels' => Invoice::ARRANGEMENTS,
            'paymentStatuses' => Invoice::PAYMENT_STATUSES,
            'shareUrl' => route('public.invoices.share', ['token' => $invoice->share_token]),
            'isPublicView' => false,
            'flashSuccess' => session('success'),
        ]);
    }

    public function updatePaymentStatus(Request $request, Invoice $invoice): RedirectResponse
    {
        $validated = $request->validate([
            'payment_status' => ['required', Rule::in(Invoice::PAYMENT_STATUSES)],
            'payment_method' => ['nullable', 'string', 'max:50'],
            'pay_date' => ['nullable', 'date'],
            'payment_reference' => ['nullable', 'string', 'max:100'],
        ]);

        $invoice->update([
            'payment_status' => $validated['payment_status'],
            'payment_method' => $validated['payment_method'] ?? $invoice->payment_method,
            'pay_date' => $validated['pay_date'] ?? ($validated['payment_status'] === 'Paid' ? now()->toDateString() : $invoice->pay_date),
            'payment_reference' => $validated['payment_reference'] ?? $invoice->payment_reference,
        ]);

        AuditLog::record('driver', $invoice->driver_id, 'Invoice Payment Updated', "{$invoice->invoice_number} marked {$invoice->payment_status}");
        if ($validated['payment_status'] === 'Paid') {
            PortalNotification::notifyUser($invoice->driver?->user_id, "Invoice {$invoice->invoice_number} Paid", "Payment of \${$invoice->final_driver_settlement} marked Paid ({$invoice->payment_method}).", 'payment');
        }

        return back()->with('success', "Invoice {$invoice->invoice_number} status updated to {$invoice->payment_status}.");
    }

    /**
     * Public shareable read-only invoice view (PDF Download, Print, Share).
     */
    public function publicShare(string $token): Response
    {
        $invoice = Invoice::with([
            'driver:id,driver_uid,full_legal_name,address,phone,email,hire_date',
            'company:id,company_uid,legal_name,usdot_number,mc_number',
            'dispatcher:id,dispatcher_uid,full_legal_name',
            'vehicle:id,vehicle_uid,unit_number,vehicle_type,year,make,model,vin,license_plate',
            'trailer:id,trailer_uid,trailer_reference_id',
        ])->where('share_token', $token)->firstOrFail();

        return Inertia::render('Admin/Invoices/Show', [
            'invoice' => $invoice,
            'arrangementLabels' => Invoice::ARRANGEMENTS,
            'paymentStatuses' => Invoice::PAYMENT_STATUSES,
            'shareUrl' => route('public.invoices.share', ['token' => $invoice->share_token]),
            'isPublicView' => true,
        ]);
    }
}
