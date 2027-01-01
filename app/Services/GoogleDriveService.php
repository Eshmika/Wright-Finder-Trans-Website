<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class GoogleDriveService
{
    private string $rootFolderId;

    public function __construct()
    {
        $this->rootFolderId = (string) config('services.google_drive.folder_id', '1UPAfgEbV6IN4nsQrPgp2f-2yptzUtPN0');
    }

    /**
     * Upload a file to Google Drive (inside the configured WFT folder) and return metadata + shareable URL.
     * Falls back cleanly to public local storage if Google Drive API credentials are not configured yet,
     * so registration never crashes while always storing the link in SQL.
     *
     * @return array{file_name: string, file_size: int, mime_type: string, google_drive_file_id: ?string, google_drive_url: string, local_path: ?string, storage_driver: string}
     */
    public function uploadFile(UploadedFile $file, string $subFolder, string $prefix = ''): array
    {
        $originalName = $file->getClientOriginalName();
        $safeBase = Str::slug(pathinfo($originalName, PATHINFO_FILENAME));
        $ext = $file->getClientOriginalExtension();
        $finalName = ($prefix ? $prefix.'_' : '').($safeBase ?: 'document').'_'.now()->format('YmdHis').($ext ? '.'.$ext : '');
        $mimeType = $file->getMimeType() ?: 'application/octet-stream';
        $fileSize = (int) $file->getSize();

        $lastError = null;

        // Option 1: Google Apps Script Web App bridge (works with personal Gmail Drive with zero quota limits)
        $appsScriptUrl = config('services.google_drive.apps_script_url');
        if ($appsScriptUrl) {
            try {
                $response = Http::timeout(45)->post($appsScriptUrl, [
                    'folderId' => $this->rootFolderId,
                    'subFolder' => $subFolder,
                    'fileName' => $finalName,
                    'mimeType' => $mimeType,
                    'contentBase64' => base64_encode((string) file_get_contents($file->getRealPath())),
                ]);

                if ($response->successful() && $response->json('success') && $response->json('fileId')) {
                    $fileId = (string) $response->json('fileId');
                    $webViewLink = (string) ($response->json('webViewLink') ?: "https://drive.google.com/file/d/{$fileId}/view?usp=sharing");

                    return [
                        'file_name' => $originalName,
                        'file_size' => $fileSize,
                        'mime_type' => $mimeType,
                        'google_drive_file_id' => $fileId,
                        'google_drive_url' => $webViewLink,
                        'local_path' => null,
                        'storage_driver' => 'google_drive',
                    ];
                }

                $lastError = $response->json('error') ?: "HTTP {$response->status()} from Google Apps Script.";
                Log::error('Google Drive Apps Script upload failed.', [
                    'status' => $response->status(),
                    'body' => substr($response->body(), 0, 500),
                ]);
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
                Log::error('Google Drive Apps Script exception.', ['error' => $e->getMessage()]);
            }
        }

        // Option 2: Direct Google Drive REST API v3 (OAuth2 Refresh Token or Service Account)
        $accessToken = $this->getAccessToken();

        if ($accessToken) {
            try {
                $targetFolderId = $this->ensureSubFolder($accessToken, $subFolder, $this->rootFolderId);
                $uploaded = $this->multipartUpload($accessToken, $file, $finalName, $mimeType, $targetFolderId);

                if ($uploaded && ! empty($uploaded['id'])) {
                    $fileId = $uploaded['id'];
                    $this->makeFileReadableByLink($accessToken, $fileId);
                    $webViewLink = $uploaded['webViewLink'] ?? "https://drive.google.com/file/d/{$fileId}/view?usp=sharing";

                    return [
                        'file_name' => $originalName,
                        'file_size' => $fileSize,
                        'mime_type' => $mimeType,
                        'google_drive_file_id' => $fileId,
                        'google_drive_url' => $webViewLink,
                        'local_path' => null,
                        'storage_driver' => 'google_drive',
                    ];
                }

                $lastError = 'Google Drive API did not return a file ID.';
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
                Log::error('Google Drive API upload failed.', [
                    'error' => $e->getMessage(),
                    'file' => $originalName,
                ]);
            }
        }

        // Strictly Google Drive only — never save to local disk
        $reason = $lastError
            ? "Google Drive upload failed: {$lastError}"
            : 'Google Drive is not configured. Please set GOOGLE_DRIVE_APPS_SCRIPT_URL (or valid Service Account / OAuth2 credentials) in .env.';

        throw ValidationException::withMessages([
            'file' => [$reason],
        ]);
    }

    /**
     * Upload raw binary content (e.g. a server-generated A4 PDF) directly to Google Drive.
     *
     * @return array{file_name: string, file_size: int, mime_type: string, google_drive_file_id: ?string, google_drive_url: string, local_path: ?string, storage_driver: string}
     */
    public function uploadContent(string $binaryContent, string $fileName, string $mimeType, string $subFolder, string $prefix = ''): array
    {
        $safeBase = Str::slug(pathinfo($fileName, PATHINFO_FILENAME));
        $ext = pathinfo($fileName, PATHINFO_EXTENSION) ?: 'pdf';
        $finalName = ($prefix ? $prefix.'_' : '').($safeBase ?: 'document').'_'.now()->format('YmdHis').'.'.$ext;
        $fileSize = strlen($binaryContent);

        $lastError = null;

        // Option 1: Google Apps Script Web App bridge
        $appsScriptUrl = config('services.google_drive.apps_script_url');
        if ($appsScriptUrl) {
            try {
                $response = Http::timeout(45)->post($appsScriptUrl, [
                    'folderId' => $this->rootFolderId,
                    'subFolder' => $subFolder,
                    'fileName' => $finalName,
                    'mimeType' => $mimeType,
                    'contentBase64' => base64_encode($binaryContent),
                ]);

                if ($response->successful() && $response->json('success') && $response->json('fileId')) {
                    $fileId = (string) $response->json('fileId');
                    $webViewLink = (string) ($response->json('webViewLink') ?: "https://drive.google.com/file/d/{$fileId}/view?usp=sharing");

                    return [
                        'file_name' => $finalName,
                        'file_size' => $fileSize,
                        'mime_type' => $mimeType,
                        'google_drive_file_id' => $fileId,
                        'google_drive_url' => $webViewLink,
                        'local_path' => null,
                        'storage_driver' => 'google_drive',
                    ];
                }

                $lastError = $response->json('error') ?: "HTTP {$response->status()} from Google Apps Script.";
                Log::error('Google Drive Apps Script binary upload failed.', [
                    'status' => $response->status(),
                    'body' => substr($response->body(), 0, 500),
                ]);
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
                Log::error('Google Drive Apps Script binary exception.', ['error' => $e->getMessage()]);
            }
        }

        // Option 2: Direct Google Drive REST API v3
        $accessToken = $this->getAccessToken();
        if ($accessToken) {
            try {
                $targetFolderId = $this->ensureSubFolder($accessToken, $subFolder, $this->rootFolderId);
                $uploaded = $this->multipartUploadBinary($accessToken, $binaryContent, $finalName, $mimeType, $targetFolderId);

                if ($uploaded && ! empty($uploaded['id'])) {
                    $fileId = $uploaded['id'];
                    $this->makeFileReadableByLink($accessToken, $fileId);
                    $webViewLink = $uploaded['webViewLink'] ?? "https://drive.google.com/file/d/{$fileId}/view?usp=sharing";

                    return [
                        'file_name' => $finalName,
                        'file_size' => $fileSize,
                        'mime_type' => $mimeType,
                        'google_drive_file_id' => $fileId,
                        'google_drive_url' => $webViewLink,
                        'local_path' => null,
                        'storage_driver' => 'google_drive',
                    ];
                }

                $lastError = 'Google Drive API did not return a file ID.';
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
                Log::error('Google Drive API binary upload failed.', [
                    'error' => $e->getMessage(),
                    'file' => $finalName,
                ]);
            }
        }

        $reason = $lastError
            ? "Google Drive upload failed: {$lastError}"
            : 'Google Drive is not configured. Please set GOOGLE_DRIVE_APPS_SCRIPT_URL (or valid Service Account / OAuth2 credentials) in .env.';

        throw ValidationException::withMessages([
            'file' => [$reason],
        ]);
    }

    public function isConfigured(): bool
    {
        if (! empty(config('services.google_drive.apps_script_url'))) {
            return true;
        }

        $sa = config('services.google_drive.service_account_json');
        if (! empty($sa)) {
            $trimmed = trim((string) $sa);
            if (str_starts_with($trimmed, '{') || file_exists($trimmed) || file_exists(base_path($trimmed))) {
                return true;
            }
        }

        return ! empty(config('services.google_drive.client_id'))
            && ! empty(config('services.google_drive.client_secret'))
            && ! empty(config('services.google_drive.refresh_token'));
    }

    public function getRootFolderUrl(): string
    {
        return "https://drive.google.com/drive/folders/{$this->rootFolderId}";
    }

    private function getAccessToken(): ?string
    {
        // Option A: OAuth2 Refresh Token
        $clientId = config('services.google_drive.client_id');
        $clientSecret = config('services.google_drive.client_secret');
        $refreshToken = config('services.google_drive.refresh_token');

        if ($clientId && $clientSecret && $refreshToken) {
            $response = Http::asForm()->timeout(15)->post('https://oauth2.googleapis.com/token', [
                'client_id' => $clientId,
                'client_secret' => $clientSecret,
                'refresh_token' => $refreshToken,
                'grant_type' => 'refresh_token',
            ]);

            if ($response->successful()) {
                return $response->json('access_token');
            }
        }

        // Option B: Service Account JSON (file path or raw/base64 JSON string)
        $saConfig = config('services.google_drive.service_account_json');
        if ($saConfig) {
            $saData = $this->parseServiceAccountJson($saConfig);
            if ($saData && ! empty($saData['client_email']) && ! empty($saData['private_key'])) {
                $jwt = $this->createServiceAccountJwt($saData['client_email'], $saData['private_key']);
                if ($jwt) {
                    $response = Http::asForm()->timeout(15)->post('https://oauth2.googleapis.com/token', [
                        'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                        'assertion' => $jwt,
                    ]);

                    if ($response->successful()) {
                        return $response->json('access_token');
                    }
                }
            }
        }

        return null;
    }

    private function parseServiceAccountJson(string $value): ?array
    {
        $trimmed = trim($value);
        if (str_starts_with($trimmed, '{')) {
            return json_decode($trimmed, true);
        }

        $decoded = base64_decode($trimmed, true);
        if ($decoded && str_starts_with(trim($decoded), '{')) {
            return json_decode($decoded, true);
        }

        $path = file_exists($trimmed) ? $trimmed : base_path($trimmed);
        if (file_exists($path)) {
            return json_decode((string) file_get_contents($path), true);
        }

        return null;
    }

    private function createServiceAccountJwt(string $clientEmail, string $privateKey): ?string
    {
        $now = time();
        $header = $this->base64UrlEncode((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $claims = $this->base64UrlEncode((string) json_encode([
            'iss' => $clientEmail,
            'scope' => 'https://www.googleapis.com/auth/drive.file',
            'aud' => 'https://oauth2.googleapis.com/token',
            'exp' => $now + 3600,
            'iat' => $now,
        ]));

        $signatureInput = "{$header}.{$claims}";
        $signature = '';
        $ok = openssl_sign($signatureInput, $signature, $privateKey, OPENSSL_ALGO_SHA256);

        return $ok ? "{$signatureInput}.".$this->base64UrlEncode($signature) : null;
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function ensureSubFolder(string $accessToken, string $path, string $parentId): string
    {
        $segments = array_values(array_filter(explode('/', str_replace('\\', '/', $path))));
        $currentParent = $parentId;

        foreach ($segments as $segment) {
            $escaped = str_replace("'", "\\'", $segment);
            $query = "mimeType='application/vnd.google-apps.folder' and name='{$escaped}' and '{$currentParent}' in parents and trashed=false";

            $search = Http::withToken($accessToken)
                ->timeout(15)
                ->get('https://www.googleapis.com/drive/v3/files', [
                    'q' => $query,
                    'fields' => 'files(id, name)',
                    'supportsAllDrives' => 'true',
                    'includeItemsFromAllDrives' => 'true',
                ]);

            $existing = $search->successful() ? $search->json('files.0.id') : null;
            if ($existing) {
                $currentParent = $existing;
                continue;
            }

            $create = Http::withToken($accessToken)
                ->timeout(15)
                ->post('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true', [
                    'name' => $segment,
                    'mimeType' => 'application/vnd.google-apps.folder',
                    'parents' => [$currentParent],
                ]);

            if ($create->successful() && $create->json('id')) {
                $currentParent = $create->json('id');
            }
        }

        return $currentParent;
    }

    private function multipartUpload(string $accessToken, UploadedFile $file, string $fileName, string $mimeType, string $parentId): ?array
    {
        return $this->multipartUploadBinary(
            $accessToken,
            (string) file_get_contents($file->getRealPath()),
            $fileName,
            $mimeType,
            $parentId
        );
    }

    private function multipartUploadBinary(string $accessToken, string $fileContent, string $fileName, string $mimeType, string $parentId): ?array
    {
        $boundary = 'wft_boundary_'.Str::random(16);
        $metadata = json_encode([
            'name' => $fileName,
            'parents' => [$parentId],
        ]);

        $body = "--{$boundary}\r\n"
            ."Content-Type: application/json; charset=UTF-8\r\n\r\n"
            ."{$metadata}\r\n"
            ."--{$boundary}\r\n"
            ."Content-Type: {$mimeType}\r\n\r\n"
            ."{$fileContent}\r\n"
            ."--{$boundary}--";

        $response = Http::withToken($accessToken)
            ->timeout(45)
            ->withBody($body, "multipart/related; boundary={$boundary}")
            ->post('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink&supportsAllDrives=true');

        return $response->successful() ? $response->json() : null;
    }

    private function makeFileReadableByLink(string $accessToken, string $fileId): void
    {
        Http::withToken($accessToken)
            ->timeout(10)
            ->post("https://www.googleapis.com/drive/v3/files/{$fileId}/permissions?supportsAllDrives=true", [
                'role' => 'reader',
                'type' => 'anyone',
            ]);
    }
}
