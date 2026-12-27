<?php

namespace App\Http\Controllers\Driver;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\AuthActivityLog;
use App\Models\Driver;
use App\Models\DriverDocument;
use App\Models\DriverExpense;
use App\Models\DriverPaymentSetup;
use App\Models\Invoice;
use App\Models\PortalMessage;
use App\Models\PortalNotification;
use App\Models\User;
use App\Services\GoogleDriveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DriverPortalController extends Controller
{
    public function __construct(private GoogleDriveService $driveService) {}

    private function resolveOwnDriver(Request $request): Driver
    {
        return Driver::where('user_id', $request->user()->id)->firstOrFail();
    }

    /**
     * Driver Portal: strictly scoped to the authenticated driver's own records ONLY.
     */
    public function index(Request $request): Response
    {
        $driver = $this->resolveOwnDriver($request);
        $driver->load([
            'company:id,company_uid,legal_name,usdot_number,mc_number',
            'currentVehicle.trailers',
            'documents',
            'activePaymentSetup',
            'loads.vehicle:id,vehicle_uid,unit_number,vehicle_type',
            'loads.trailer:id,trailer_uid,trailer_reference_id',
            'expenses',
            'invoices',
            'messages.sender:id,name,role',
        ]);

        $notifications = PortalNotification::where('user_id', $request->user()->id)
            ->latest()
            ->take(30)
            ->get();

        return Inertia::render('Driver/Portal', [
            'driver' => $driver,
            'notifications' => $notifications,
            'documentTypes' => Driver::ALL_DOCUMENT_TYPES,
            'paymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'expenseCategories' => DriverExpense::CATEGORIES,
            'expenseEntryTypes' => DriverExpense::ENTRY_TYPES,
            'flashSuccess' => session('success'),
        ]);
    }

    /**
     * Driver resets their own username or password securely.
     */
    public function updateCredentials(Request $request): RedirectResponse
    {
        $user = $request->user();
        $driver = $this->resolveOwnDriver($request);

        $validated = $request->validate([
            'username' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('users', 'username')->ignore($user->id)],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ]);

        $updates = [];
        if (! empty($validated['username']) && $validated['username'] !== $user->username) {
            $updates['username'] = $validated['username'];
            AuthActivityLog::logEvent($user->id, $validated['username'], 'username_updated', 'Driver updated own username', $user->id);
        }
        if (! empty($validated['password'])) {
            $updates['password'] = $validated['password'];
            $updates['must_change_password'] = false;
            AuthActivityLog::logEvent($user->id, $user->username ?: $user->email, 'password_changed', 'Driver updated own password', $user->id);
        }

        if (! empty($updates)) {
            $user->update($updates);
            AuditLog::record('driver', $driver->id, 'Self-Service Credentials Updated', 'Driver updated portal username/password.');
        }

        return back()->with('success', 'Your login credentials have been updated.');
    }

    /**
     * Driver uploads expiring/missing documents directly to Google Drive.
     */
    public function uploadDocument(Request $request): RedirectResponse
    {
        $driver = $this->resolveOwnDriver($request);

        $validated = $request->validate([
            'document_type' => ['required', Rule::in(array_keys(Driver::ALL_DOCUMENT_TYPES))],
            'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
            'expires_at' => ['nullable', 'date'],
        ]);

        $meta = $this->driveService->uploadFile(
            $request->file('file'),
            "Drivers/{$driver->driver_uid}",
            $validated['document_type']
        );

        DriverDocument::updateOrCreate(
            ['driver_id' => $driver->id, 'document_type' => $validated['document_type']],
            [
                'file_name' => $meta['file_name'],
                'file_size' => $meta['file_size'],
                'mime_type' => $meta['mime_type'],
                'google_drive_file_id' => $meta['google_drive_file_id'],
                'google_drive_url' => $meta['google_drive_url'],
                'local_path' => $meta['local_path'],
                'uploaded_at' => now(),
                'expires_at' => $validated['expires_at'] ?? null,
                'status' => 'Pending Review',
                'admin_notes' => null,
            ]
        );

        $driver->syncRegistrationStatus();
        AuditLog::record('driver', $driver->id, 'Driver Uploaded Document', Driver::ALL_DOCUMENT_TYPES[$validated['document_type']].' uploaded via Driver Portal.');

        return back()->with('success', Driver::ALL_DOCUMENT_TYPES[$validated['document_type']].' uploaded to Google Drive for Admin review.');
    }

    /**
     * Driver logs expenses/credits/load payments with pickup/drop-off destination, receipt image (Google Drive) & GPS tracking!
     */
    public function storeExpense(Request $request): RedirectResponse
    {
        $driver = $this->resolveOwnDriver($request);

        $validated = $request->validate([
            'category' => ['required', Rule::in(array_keys(DriverExpense::CATEGORIES))],
            'expense_date' => ['required', 'date'],
            'amount' => ['required', 'numeric', 'min:0'],
            'pickup_destination' => ['nullable', 'string', 'max:255'],
            'dropoff_destination' => ['nullable', 'string', 'max:255'],
            'location_label' => ['nullable', 'string', 'max:255'],
            'gps_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'gps_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'who_paid' => ['nullable', Rule::in(['Driver', 'Company', 'WFT'])],
            'notes' => ['nullable', 'string', 'max:1000'],
            'receipt_image' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $receiptMeta = null;
        if ($request->hasFile('receipt_image')) {
            $receiptMeta = $this->driveService->uploadFile(
                $request->file('receipt_image'),
                "Drivers/{$driver->driver_uid}/Receipts",
                $validated['category']
            );
        }

        $entryType = match ($validated['category']) {
            'credit', 'detention' => 'credit',
            'cash_advance' => 'advance',
            default => 'expense',
        };

        DriverExpense::create([
            'driver_id' => $driver->id,
            'company_id' => $driver->company_id,
            'vehicle_id' => $driver->current_vehicle_id,
            'entry_type' => $entryType,
            'category' => $validated['category'],
            'expense_date' => $validated['expense_date'],
            'amount' => $validated['amount'],
            'who_paid' => ($validated['who_paid'] ?? null) ?: 'Driver',
            'pickup_destination' => $validated['pickup_destination'] ?? null,
            'dropoff_destination' => $validated['dropoff_destination'] ?? null,
            'location_label' => $validated['location_label'] ?? null,
            'gps_latitude' => $validated['gps_latitude'] ?? null,
            'gps_longitude' => $validated['gps_longitude'] ?? null,
            'receipt_file_name' => $receiptMeta['file_name'] ?? null,
            'receipt_google_drive_file_id' => $receiptMeta['google_drive_file_id'] ?? null,
            'receipt_google_drive_url' => $receiptMeta['google_drive_url'] ?? null,
            'status' => 'Pending',
            'notes' => $validated['notes'] ?? null,
            'created_by' => $request->user()->id,
        ]);

        AuditLog::record('driver', $driver->id, 'Driver Expense Logged', "{$validated['category']} (\${$validated['amount']}) logged via Driver Portal.");

        return back()->with('success', 'Expense entry and receipt saved successfully.');
    }

    /**
     * Driver views their OWN invoice only (strictly verified against driver_id).
     */
    public function showInvoice(Request $request, Invoice $invoice): Response
    {
        $driver = $this->resolveOwnDriver($request);
        abort_unless($invoice->driver_id === $driver->id, 403, 'You can only view your own payment statements.');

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
            'isPublicView' => true,
            'backUrl' => route('driver.portal.index'),
        ]);
    }

    public function sendMessage(Request $request): RedirectResponse
    {
        $driver = $this->resolveOwnDriver($request);

        $validated = $request->validate([
            'subject' => ['nullable', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:2000'],
        ]);

        PortalMessage::create([
            'driver_id' => $driver->id,
            'sender_user_id' => $request->user()->id,
            'sender_role' => 'driver',
            'subject' => $validated['subject'] ?: 'Message from Driver',
            'body' => $validated['body'],
        ]);

        return back()->with('success', 'Message sent to WFT Dispatch / Admin.');
    }

    public function markNotificationsRead(Request $request): RedirectResponse
    {
        PortalNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return back()->with('success', 'Notifications marked as read.');
    }
}
