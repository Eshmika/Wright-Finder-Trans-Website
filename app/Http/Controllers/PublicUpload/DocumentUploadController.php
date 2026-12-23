<?php

namespace App\Http\Controllers\PublicUpload;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\DocumentUploadLink;
use App\Models\Driver;
use App\Models\DriverDocument;
use App\Services\GoogleDriveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DocumentUploadController extends Controller
{
    public function __construct(private GoogleDriveService $driveService) {}

    public function show(string $token): Response
    {
        $link = DocumentUploadLink::where('token', $token)->firstOrFail();

        if ($link->isExpired()) {
            return Inertia::render('Public/DocumentUpload', [
                'expired' => true,
                'link' => $link,
            ]);
        }

        if ($link->target_type === 'company') {
            $target = Company::with('documents')->findOrFail($link->target_id);
            $documentTypes = Company::ALL_DOCUMENT_TYPES;
            $targetName = $target->legal_name;
            $targetUid = $target->company_uid;
        } else {
            $target = Driver::with('documents')->findOrFail($link->target_id);
            $documentTypes = Driver::ALL_DOCUMENT_TYPES;
            $targetName = $target->full_legal_name;
            $targetUid = $target->driver_uid;
        }

        return Inertia::render('Public/DocumentUpload', [
            'expired' => false,
            'link' => $link,
            'targetName' => $targetName,
            'targetUid' => $targetUid,
            'documents' => $target->documents,
            'documentTypes' => $documentTypes,
            'flashSuccess' => session('success'),
        ]);
    }

    public function upload(Request $request, string $token): RedirectResponse
    {
        $link = DocumentUploadLink::where('token', $token)->firstOrFail();
        abort_if($link->isExpired(), 410, 'This upload link has expired.');

        if ($link->target_type === 'company') {
            $company = Company::findOrFail($link->target_id);
            $validated = $request->validate([
                'document_type' => ['required', Rule::in(array_keys(Company::ALL_DOCUMENT_TYPES))],
                'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
                'expires_at' => ['nullable', 'date'],
            ]);

            $meta = $this->driveService->uploadFile(
                $request->file('file'),
                "Companies/{$company->company_uid}",
                $validated['document_type']
            );

            CompanyDocument::updateOrCreate(
                [
                    'company_id' => $company->id,
                    'document_type' => $validated['document_type'],
                ],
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

            $company->syncRegistrationStatus();
            $label = Company::ALL_DOCUMENT_TYPES[$validated['document_type']];
        } else {
            $driver = Driver::findOrFail($link->target_id);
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
                [
                    'driver_id' => $driver->id,
                    'document_type' => $validated['document_type'],
                ],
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
            $label = Driver::ALL_DOCUMENT_TYPES[$validated['document_type']];
        }

        return back()->with('success', "{$label} uploaded successfully! Thank you.");
    }
}
