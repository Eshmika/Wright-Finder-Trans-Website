<?php

namespace App\Http\Controllers\Driver;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\AuthActivityLog;
use App\Models\Driver;
use App\Models\DriverAccount;
use App\Models\DriverDocument;
use App\Models\DriverExpense;
use App\Models\DriverPaymentSetup;
use App\Models\Invoice;
use App\Models\PortalMessage;
use App\Models\PortalNotification;
use App\Services\GoogleDriveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DriverPortalController extends Controller
{
    public function __construct(private GoogleDriveService $driveService) {}

    private function resolveOwnAccount(): DriverAccount
    {
        /** @var DriverAccount $account */
        $account = Auth::guard('driver')->user();

        return $account;
    }

    private function resolveOwnDriver(): Driver
    {
        return Driver::findOrFail($this->resolveOwnAccount()->driver_id);
    }

    /**
     * Driver Portal: strictly scoped to the authenticated driver account's OWN records ONLY.
     */
    public function index(): Response
    {
        $account = $this->resolveOwnAccount();
        $driver = $this->resolveOwnDriver();
        $driver->load([
            'company:id,company_uid,legal_name,usdot_number,mc_number',
            'currentVehicle.trailers',
            'documents',
            'activePaymentSetup',
            'paymentSetups',
            'loads.vehicle:id,vehicle_uid,unit_number,vehicle_type',
            'loads.trailer:id,trailer_uid,trailer_reference_id',
            'expenses',
            'invoices',
            'messages.sender:id,name,role',
            'messages.senderDriver:id,full_legal_name',
        ]);

        $notifications = PortalNotification::where('driver_id', $driver->id)
            ->latest()
            ->take(30)
            ->get();

        return Inertia::render('Driver/Portal', [
            'driver' => $driver,
            'account' => [
                'username' => $account->username,
                'email' => $account->email,
                'last_login_at' => $account->last_login_at,
                'must_change_password' => $account->must_change_password,
            ],
            'notifications' => $notifications,
            'documentTypes' => Driver::ALL_DOCUMENT_TYPES,
            'paymentMethods' => DriverPaymentSetup::PAYMENT_METHODS,
            'expenseCategories' => DriverExpense::CATEGORIES,
            'expenseEntryTypes' => DriverExpense::ENTRY_TYPES,
            'flashSuccess' => session('success'),
        ]);
    }

    /**
     * Driver updates their own profile details EXCEPT Full Name and Company (which are locked to Admin).
     */
    public function updateProfile(Request $request): RedirectResponse
    {
        $account = $this->resolveOwnAccount();
        $driver = $this->resolveOwnDriver();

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
            'date_of_birth' => ['nullable', 'date'],
            'phone' => ['required', 'string', 'max:40', $tenDigitPhoneRule],
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('drivers', 'email')->ignore($driver->id),
                Rule::unique('driver_accounts', 'email')->ignore($account->id),
            ],
            'address' => ['required', 'string', 'max:1000'],
            'emergency_contact_name' => ['nullable', 'string', 'max:255'],
            'emergency_contact_relationship' => ['nullable', 'string', 'max:80'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],
            'license_number' => ['required', 'string', 'max:80'],
            'license_state' => ['required', 'string', 'max:20'],
            'license_category' => ['required', Rule::in(['CDL', 'Driver License'])],
            'license_class' => ['nullable', 'string', 'max:30'],
            'restrictions' => ['nullable', 'string', 'max:255'],
            'license_expires_at' => ['required', 'date'],
            'medical_card_expires_at' => ['nullable', 'date'],
        ]);

        // Explicitly NEVER modify full_legal_name or company_id
        $normalizedEmail = strtolower(trim($validated['email']));
        $validated['email'] = $normalizedEmail;

        $old = $driver->only(array_keys($validated));
        $driver->update($validated);

        if ($account->email !== $normalizedEmail) {
            $account->update(['email' => $normalizedEmail]);
        }

        AuditLog::record(
            'driver',
            $driver->id,
            'Driver Updated Own Profile',
            "Driver {$driver->driver_uid} updated personal/contact/license details via Driver Portal.",
            $old,
            $validated
        );

        return back()->with('success', 'Your profile details have been updated.');
    }

    /**
     * Driver resets their own username or password on their dedicated DriverAccount.
     */
    public function updateCredentials(Request $request): RedirectResponse
    {
        $account = $this->resolveOwnAccount();
        $driver = $this->resolveOwnDriver();

        $validated = $request->validate([
            'username' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('driver_accounts', 'username')->ignore($account->id)],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ]);

        $updates = [];
        if (! empty($validated['username']) && $validated['username'] !== $account->username) {
            $updates['username'] = $validated['username'];
            AuthActivityLog::logEvent(null, $validated['username'], 'username_updated', 'Driver updated own username', null, $account->id);
        }
        if (! empty($validated['password'])) {
            $updates['password'] = $validated['password'];
            $updates['must_change_password'] = false;
            AuthActivityLog::logEvent(null, $account->username, 'password_changed', 'Driver updated own password', null, $account->id);
        }

        if (! empty($updates)) {
            $account->update($updates);
            AuditLog::record('driver', $driver->id, 'Driver Credentials Updated', 'Driver updated portal username/password.');
        }

        return back()->with('success', 'Your Driver Portal username / password has been updated.');
    }

    /**
     * Driver uploads expiring/missing documents directly to Google Drive.
     */
    public function uploadDocument(Request $request): RedirectResponse
    {
        $driver = $this->resolveOwnDriver();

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
     * Driver logs expenses/credits/load payments with pickup/drop-off destination, date, amount, receipt image (Google Drive) & GPS tracking!
     */
    public function storeExpense(Request $request): RedirectResponse
    {
        $driver = $this->resolveOwnDriver();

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
            'created_by' => null,
        ]);

        AuditLog::record('driver', $driver->id, 'Driver Expense Logged', "{$validated['category']} (\${$validated['amount']}) logged via Driver Portal.");

        return back()->with('success', 'Expense entry, GPS location, and receipt saved successfully.');
    }

    /**
     * Driver views their OWN invoice only (strictly verified against driver_id).
     */
    public function showInvoice(Invoice $invoice): Response
    {
        $driver = $this->resolveOwnDriver();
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
        $driver = $this->resolveOwnDriver();

        $validated = $request->validate([
            'subject' => ['nullable', 'string', 'max:255'],
            'body' => ['nullable', 'required_without:attachment', 'string', 'max:2000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,doc,docx,xls,xlsx,jpg,jpeg,png,webp,txt', 'max:10240'],
        ]);

        $attachmentMeta = null;
        if ($request->hasFile('attachment')) {
            $attachmentMeta = $this->driveService->uploadFile(
                $request->file('attachment'),
                "Drivers/{$driver->driver_uid}/Inbox",
                'inbox_driver'
            );
        }

        $bodyText = trim((string) ($validated['body'] ?? ''));
        if ($bodyText === '' && $attachmentMeta) {
            $bodyText = "Attached file: {$attachmentMeta['file_name']}";
        }

        PortalMessage::create([
            'driver_id' => $driver->id,
            'sender_user_id' => null,
            'sender_driver_id' => $driver->id,
            'sender_role' => 'driver',
            'subject' => ($validated['subject'] ?? null) ?: 'Message from Driver',
            'body' => $bodyText,
            'attachment_file_name' => $attachmentMeta['file_name'] ?? null,
            'attachment_mime_type' => $attachmentMeta['mime_type'] ?? null,
            'attachment_file_size' => $attachmentMeta['file_size'] ?? null,
            'attachment_google_drive_file_id' => $attachmentMeta['google_drive_file_id'] ?? null,
            'attachment_google_drive_url' => $attachmentMeta['google_drive_url'] ?? null,
        ]);

        return back()->with('success', 'Message sent to WFT Dispatch / Admin.');
    }

    public function markNotificationsRead(): RedirectResponse
    {
        $driver = $this->resolveOwnDriver();

        PortalNotification::where('driver_id', $driver->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return back()->with('success', 'Notifications marked as read.');
    }
}
