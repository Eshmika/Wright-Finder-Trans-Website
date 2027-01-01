<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use App\Models\AuditLog;
use App\Models\Company;
use App\Services\GoogleDriveService;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function __construct(private GoogleDriveService $driveService) {}

    /**
     * Display the user's profile form (plus Wright Finder Trans LLC Company Profile for Admins).
     */
    public function edit(Request $request): Response
    {
        $isAdmin = $request->user()?->isAdmin() ?? false;
        $wftCompany = $isAdmin ? Company::findOrCreateWftCompany($request->user()->id) : null;

        return Inertia::render('Profile/Edit', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => session('status'),
            'isAdmin' => $isAdmin,
            'wftCompany' => $wftCompany,
            'flashSuccess' => session('success'),
        ]);
    }

    /**
     * Update Wright Finder Trans LLC's own company information (Admin only).
     */
    public function updateWftCompany(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403, 'Only an authorized Admin can update Wright Finder Trans LLC company information.');

        $wft = Company::findOrCreateWftCompany($request->user()->id);

        $tenDigitPhoneRule = function (string $attribute, mixed $value, \Closure $fail) {
            if ($value === null || trim((string) $value) === '') {
                return;
            }
            $digits = preg_replace('/\D+/', '', (string) $value);
            if (strlen($digits) !== 10) {
                $fail('Phone / fax numbers must contain exactly 10 digits.');
            }
        };

        $validated = $request->validate([
            'legal_name' => ['required', 'string', 'max:255'],
            'dba_name' => ['nullable', 'string', 'max:255'],

            // Multiple owners with ownership percentages
            'owners' => ['nullable', 'array'],
            'owners.*.name' => ['required', 'string', 'max:255'],
            'owners.*.ownership_percentage' => ['required', 'numeric', 'min:0', 'max:100'],
            'owners.*.title' => ['nullable', 'string', 'max:100'],
            'owners.*.phone' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],
            'owners.*.email' => ['nullable', 'email', 'max:255'],

            // Addresses (Physical & Mailing)
            'address' => ['required', 'string', 'max:1000'],
            'mailing_address' => ['nullable', 'string', 'max:1000'],

            // Phone numbers
            'phone' => ['required', 'string', 'max:40', $tenDigitPhoneRule],
            'owner_phone' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],
            'manager_phone' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],
            'fax_number' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],

            // Emails
            'email' => ['required', 'email', 'max:255'],
            'secondary_email' => ['nullable', 'email', 'max:255'],
            'owner_email' => ['nullable', 'email', 'max:255'],

            // Authority & Tax / Regulatory Numbers
            'usdot_number' => ['required', 'string', 'max:50', Rule::unique('companies', 'usdot_number')->ignore($wft->id)],
            'mc_number' => ['nullable', 'string', 'max:50'],
            'kyu_number' => ['nullable', 'string', 'max:50'],
            'ff_number' => ['nullable', 'string', 'max:50'],
            'ein_number' => ['nullable', 'string', 'max:50'],
            'scac_code' => ['nullable', 'string', 'max:30'],
            'ucr_number' => ['nullable', 'string', 'max:50'],
            'ifta_number' => ['nullable', 'string', 'max:50'],
            'additional_numbers' => ['nullable', 'array'],
            'additional_numbers.*.label' => ['required', 'string', 'max:100'],
            'additional_numbers.*.value' => ['required', 'string', 'max:100'],

            // Multiple Bank Accounts
            'bank_accounts' => ['nullable', 'array'],
            'bank_accounts.*.bank_name' => ['required', 'string', 'max:255'],
            'bank_accounts.*.account_holder_name' => ['nullable', 'string', 'max:255'],
            'bank_accounts.*.account_type' => ['nullable', 'string', 'max:50'],
            'bank_accounts.*.routing_number' => ['nullable', 'string', 'max:40'],
            'bank_accounts.*.account_number' => ['nullable', 'string', 'max:60'],
            'bank_accounts.*.zelle_contact' => ['nullable', 'string', 'max:120'],
            'bank_accounts.*.is_primary' => ['nullable', 'boolean'],
            'bank_accounts.*.notes' => ['nullable', 'string', 'max:500'],

            // Factoring Information
            'factoring_info' => ['nullable', 'array'],
            'factoring_info.enabled' => ['nullable', 'boolean'],
            'factoring_info.company_name' => ['nullable', 'string', 'max:255'],
            'factoring_info.contact_name' => ['nullable', 'string', 'max:255'],
            'factoring_info.phone' => ['nullable', 'string', 'max:40', $tenDigitPhoneRule],
            'factoring_info.email' => ['nullable', 'email', 'max:255'],
            'factoring_info.account_number' => ['nullable', 'string', 'max:100'],
            'factoring_info.fee_percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'factoring_info.notice_of_assignment_date' => ['nullable', 'date'],
            'factoring_info.notes' => ['nullable', 'string', 'max:1000'],

            // Optional Company Logo (Google Drive)
            'logo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,svg', 'max:5120'],
        ]);

        // Validate total owner percentage <= 100%
        $owners = array_values($validated['owners'] ?? []);
        $totalPct = array_reduce($owners, fn (float $sum, array $o) => $sum + (float) ($o['ownership_percentage'] ?? 0), 0.0);
        if ($totalPct > 100.01) {
            return back()->withErrors([
                'owners' => "Total ownership percentage cannot exceed 100% (currently {$totalPct}%).",
            ]);
        }

        $primaryOwnerName = ! empty($owners[0]['name']) ? $owners[0]['name'] : $wft->owner_full_name;

        $updateData = [
            'legal_name' => $validated['legal_name'],
            'dba_name' => $validated['dba_name'] ?? null,
            'owner_full_name' => $primaryOwnerName,
            'owners' => $owners,
            'address' => $validated['address'],
            'mailing_address' => ($validated['mailing_address'] ?? null) ?: null,
            'phone' => $validated['phone'],
            'owner_phone' => ($validated['owner_phone'] ?? null) ?: null,
            'manager_phone' => ($validated['manager_phone'] ?? null) ?: null,
            'fax_number' => ($validated['fax_number'] ?? null) ?: null,
            'email' => $validated['email'],
            'secondary_email' => ($validated['secondary_email'] ?? null) ?: null,
            'owner_email' => ($validated['owner_email'] ?? null) ?: null,
            'usdot_number' => $validated['usdot_number'],
            'mc_number' => ($validated['mc_number'] ?? null) ?: null,
            'kyu_number' => ($validated['kyu_number'] ?? null) ?: null,
            'ff_number' => ($validated['ff_number'] ?? null) ?: null,
            'ein_number' => ($validated['ein_number'] ?? null) ?: null,
            'scac_code' => ($validated['scac_code'] ?? null) ?: null,
            'ucr_number' => ($validated['ucr_number'] ?? null) ?: null,
            'ifta_number' => ($validated['ifta_number'] ?? null) ?: null,
            'additional_numbers' => array_values($validated['additional_numbers'] ?? []),
            'bank_accounts' => array_values($validated['bank_accounts'] ?? []),
            'factoring_info' => $validated['factoring_info'] ?? null,
        ];

        if ($request->hasFile('logo')) {
            $meta = $this->driveService->uploadFile(
                $request->file('logo'),
                "Companies/{$wft->company_uid}/Logo",
                'wft_logo'
            );
            $updateData['logo_file_name'] = $meta['file_name'];
            $updateData['logo_google_drive_file_id'] = $meta['google_drive_file_id'];
            $updateData['logo_google_drive_url'] = $meta['google_drive_url'];
        }

        $wft->update($updateData);

        AuditLog::record(
            'company',
            $wft->id,
            'WFT Company Profile Updated',
            "Updated Wright Finder Trans LLC profile ({$wft->legal_name}, USDOT #{$wft->usdot_number})."
        );

        return Redirect::route('profile.edit')->with('success', 'Wright Finder Trans LLC company information saved successfully.');
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->validated());

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        return Redirect::route('profile.edit');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
