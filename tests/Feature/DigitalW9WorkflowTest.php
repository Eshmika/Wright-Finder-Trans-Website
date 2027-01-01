<?php

namespace Tests\Feature;

use App\Mail\W9RequestMail;
use App\Models\Company;
use App\Models\CompanyDocument;
use App\Models\User;
use App\Models\W9Submission;
use App\Services\GoogleDriveService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Mockery;
use Tests\TestCase;

class DigitalW9WorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_end_to_end_digital_w9_send_sign_review_approve_export_a4_pdf_and_upload_to_drive(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => 'admin']);
        $company = Company::create([
            'legal_name' => 'Apex Freight LLC',
            'dba_name' => 'Apex Freight',
            'email' => 'owner@apexfreight.com',
            'phone' => '(404) 555-8888',
            'address' => '100 Highway Blvd, Atlanta, GA 30301',
            'owner_full_name' => 'Alex Owner',
            'usdot_number' => '9988776',
            'mc_number' => '665544',
            'created_by' => $admin->id,
        ]);

        // 1. Admin emails digital W-9 to owner to complete & sign
        $this->actingAs($admin)
            ->post(route('admin.companies.w9.send', $company), [
                'recipient_email' => 'owner@apexfreight.com',
                'message' => 'Please complete and sign your W-9.',
            ])
            ->assertRedirect()
            ->assertSessionHas('generatedW9Link');

        $w9 = W9Submission::where('company_id', $company->id)->firstOrFail();
        $this->assertEquals('Sent', $w9->status);

        Mail::assertSent(W9RequestMail::class, function (W9RequestMail $mail) use ($w9) {
            return $mail->hasTo('owner@apexfreight.com')
                && $mail->w9->id === $w9->id;
        });

        // 2. Owner opens public signing link and submits filled & digitally signed Form W-9
        $this->get(route('public.w9.show', $w9->token))->assertOk();

        // 1x1 transparent PNG data URI simulating canvas signature
        $fakeSigPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

        $this->post(route('public.w9.submit', $w9->token), [
            'line1_name' => 'Apex Freight LLC',
            'line2_business_name' => 'Apex Freight',
            'tax_classification' => 'llc',
            'llc_tax_code' => 'S',
            'has_foreign_partners' => false,
            'address_line' => '100 Highway Blvd',
            'city_state_zip' => 'Atlanta, GA 30301',
            'tin_type' => 'ein',
            'ein_digits' => '123456789',
            'signature_type' => 'draw',
            'signature_data' => $fakeSigPng,
            'signed_date' => '2027-01-01',
        ])->assertRedirect();

        $w9->refresh();
        $this->assertEquals('Submitted', $w9->status);
        $this->assertEquals('123456789', $w9->ein_digits);
        $this->assertEquals('S', $w9->llc_tax_code);
        $this->assertNotNull($w9->submitted_at);

        // Immediately visible as Pending Review in Business Documents & Compliance Review
        $w9Doc = CompanyDocument::where('company_id', $company->id)
            ->where('document_type', 'w9_form')
            ->firstOrFail();
        $this->assertEquals('Pending Review', $w9Doc->status);

        // 3. Admin exports/previews A4 PDF directly
        $pdfResponse = $this->actingAs($admin)
            ->get(route('admin.companies.w9.pdf', [$company, $w9]));
        $pdfResponse->assertOk();
        $pdfResponse->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $pdfResponse->getContent());

        // 4. Admin approves W-9 -> generates A4 PDF -> uploads to Google Drive -> syncs to Business Documents
        $driveMock = Mockery::mock(GoogleDriveService::class);
        $driveMock->shouldReceive('uploadContent')
            ->once()
            ->withArgs(function (string $binary, string $fileName, string $mime, string $subFolder, string $prefix) use ($company) {
                return str_starts_with($binary, '%PDF-')
                    && $mime === 'application/pdf'
                    && $subFolder === "Companies/{$company->company_uid}"
                    && $prefix === 'w9_form';
            })
            ->andReturn([
                'file_name' => "w9_form_form-w9-{$company->company_uid}.pdf",
                'file_size' => 18500,
                'mime_type' => 'application/pdf',
                'google_drive_file_id' => 'drive-w9-pdf-001',
                'google_drive_url' => 'https://drive.google.com/file/d/drive-w9-pdf-001/view?usp=sharing',
                'local_path' => null,
                'storage_driver' => 'google_drive',
            ]);
        $this->app->instance(GoogleDriveService::class, $driveMock);

        $this->actingAs($admin)
            ->post(route('admin.companies.w9.approve', [$company, $w9]), [
                'admin_notes' => 'Verified EIN and signature.',
            ])
            ->assertRedirect(route('admin.companies.show', $company));

        $w9->refresh();
        $this->assertEquals('Approved', $w9->status);
        $this->assertEquals('drive-w9-pdf-001', $w9->google_drive_file_id);
        $this->assertEquals('https://drive.google.com/file/d/drive-w9-pdf-001/view?usp=sharing', $w9->google_drive_url);

        // Synced directly into Business Documents & Compliance Review (`company_documents`)
        $w9Doc->refresh();
        $this->assertEquals('Approved', $w9Doc->status);
        $this->assertEquals('drive-w9-pdf-001', $w9Doc->google_drive_file_id);
        $this->assertEquals('https://drive.google.com/file/d/drive-w9-pdf-001/view?usp=sharing', $w9Doc->google_drive_url);
        $this->assertEquals('application/pdf', $w9Doc->mime_type);
    }
}
