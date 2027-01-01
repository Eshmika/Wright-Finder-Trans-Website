<?php

namespace App\Services;

use App\Models\W9Submission;
use Barryvdh\DomPDF\Facade\Pdf;

class W9PdfService
{
    /**
     * Generate a crisp, single-page A4 PDF reproducing IRS Form W-9 (Rev. March 2024)
     * with all filled details and embedded digital signature.
     */
    public function generateA4Pdf(W9Submission $w9): string
    {
        $w9->loadMissing('company');

        $pdf = Pdf::loadView('pdf.w9-a4', [
            'w9' => $w9,
            'ssn' => $w9->ssnArray(),
            'ein' => $w9->einArray(),
        ])
            ->setPaper('a4', 'portrait')
            ->setOptions([
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => false,
                'defaultFont' => 'Helvetica',
                'dpi' => 150,
            ]);

        return $pdf->output();
    }

    public function buildFileName(W9Submission $w9): string
    {
        $uid = $w9->company?->company_uid ?? 'WFT';

        return "Form_W9_{$uid}.pdf";
    }
}
