<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>Document Upload Request - Wright Finder Trans LLC</title>
    <style>
        body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
        table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
        img { border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
        body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #f1f5f9; font-family: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
        @media only screen and (max-width: 600px) {
            .email-container { width: 100% !important; border-radius: 0 !important; }
            .mobile-pad { padding: 24px 18px !important; }
            .mobile-header { padding: 22px 18px !important; }
            .mobile-title { font-size: 20px !important; line-height: 26px !important; }
            .mobile-cta { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
            .mobile-stack { display: block !important; width: 100% !important; text-align: left !important; margin-top: 8px !important; }
        }
    </style>
</head>
<body style="margin:0; padding:0; background-color:#f1f5f9;">
    <!-- Preheader -->
    <div style="display:none; max-height:0; overflow:hidden; font-size:1px; line-height:1px; color:#f1f5f9;">
        Action required: Please upload your compliance documents for {{ $profileName }} ({{ $profileUid }}) via Wright Finder Trans secure portal.
    </div>

    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f1f5f9; padding: 28px 12px;">
        <tr>
            <td align="center">
                <!-- Main Container -->
                <table role="presentation" cellpadding="0" cellspacing="0" width="600" class="email-container" style="max-width:600px; width:100%; background-color:#ffffff; border-radius:20px; overflow:hidden; box-shadow:0 10px 25px rgba(15,23,42,0.08); border:1px solid #e2e8f0;">

                    <!-- Vivid Red Brand Header -->
                    <tr>
                        <td class="mobile-header" style="background-color:#fd2a29; padding:26px 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                                <tr>
                                    <td valign="middle">
                                        <div style="font-size:18px; font-weight:900; letter-spacing:1.2px; color:#ffffff; text-transform:uppercase; line-height:1.2;">
                                            WRIGHT FINDER TRANS LLC
                                        </div>
                                        <div style="font-size:11px; font-weight:600; letter-spacing:1.4px; color:#fee2e2; text-transform:uppercase; margin-top:4px;">
                                            Secure Compliance Document Portal
                                        </div>
                                    </td>
                                    <td align="right" valign="middle" class="mobile-stack">
                                        <span style="display:inline-block; background-color:rgba(0,0,0,0.22); color:#ffffff; font-size:11px; font-weight:700; padding:6px 12px; border-radius:999px; border:1px solid rgba(255,255,255,0.25); letter-spacing:0.5px;">
                                            {{ $profileUid }}
                                        </span>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Deep Navy Accent Strip -->
                    <tr>
                        <td style="background-color:#232754; padding:12px 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                                <tr>
                                    <td style="font-size:12px; font-weight:700; color:#ffffff;">
                                        <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background-color:#34d399; margin-right:8px; vertical-align:middle;"></span>
                                        {{ $uploadLink->target_type === 'company' ? 'Business Onboarding Documents' : 'Driver Qualification Documents' }}
                                    </td>
                                    <td align="right" style="font-size:11px; font-weight:600; color:#cbd5e1;">
                                        Expires {{ $uploadLink->expires_at->format('M d, Y') }}
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Body Content -->
                    <tr>
                        <td class="mobile-pad" style="padding:32px;">
                            <h1 class="mobile-title" style="margin:0 0 12px 0; font-size:22px; font-weight:800; color:#0f172a; line-height:1.3;">
                                Hello {{ $recipientName }},
                            </h1>

                            <p style="margin:0 0 20px 0; font-size:14px; line-height:1.65; color:#475569;">
                                {{ $uploadLink->message ?: "Please upload your required compliance documents for {$profileName} using the secure link below. Uploaded files are stored safely and linked directly to your Wright Finder Trans profile." }}
                            </p>

                            <!-- Profile Summary Box -->
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; margin-bottom:22px;">
                                <tr>
                                    <td style="padding:16px 18px;">
                                        <div style="font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#64748b; margin-bottom:6px;">
                                            Profile Details
                                        </div>
                                        <div style="font-size:14px; font-weight:700; color:#0f172a;">
                                            {{ $profileName }}
                                        </div>
                                        <div style="font-size:12px; color:#64748b; margin-top:2px;">
                                            Profile ID: <strong style="color:#232754;">{{ $profileUid }}</strong>
                                        </div>
                                    </td>
                                </tr>
                            </table>

                            <!-- Requested Documents List -->
                            @if(!empty($requestedDocumentLabels))
                                <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#232754; margin-bottom:10px;">
                                    Requested Documents
                                </div>
                                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e2e8f0; border-radius:14px; overflow:hidden; margin-bottom:26px;">
                                    @foreach($requestedDocumentLabels as $index => $docLabel)
                                        <tr>
                                            <td style="padding:12px 16px; background-color:{{ $index % 2 === 0 ? '#ffffff' : '#f8fafc' }}; border-bottom:{{ $loop->last ? 'none' : '1px solid #e2e8f0' }};">
                                                <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                                                    <tr>
                                                        <td style="font-size:13px; font-weight:700; color:#1e293b;">
                                                            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background-color:#fd2a29; margin-right:10px; vertical-align:middle;"></span>
                                                            {{ $docLabel }}
                                                        </td>
                                                        <td align="right">
                                                            <span style="display:inline-block; font-size:10px; font-weight:700; color:#b91c1c; background-color:#fef2f2; border:1px solid #fecaca; padding:3px 9px; border-radius:999px;">
                                                                Needed
                                                            </span>
                                                        </td>
                                                    </tr>
                                                </table>
                                            </td>
                                        </tr>
                                    @endforeach
                                </table>
                            @endif

                            <!-- Primary CTA Button -->
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:24px;">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $uploadUrl }}" target="_blank" class="mobile-cta" style="display:inline-block; background-color:#232754; color:#ffffff; font-size:14px; font-weight:700; text-decoration:none; padding:15px 34px; border-radius:12px; border-bottom:3px solid #fd2a29; letter-spacing:0.3px;">
                                            Upload Documents Securely &rarr;
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <!-- Accepted formats & fallback link -->
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; margin-bottom:20px;">
                                <tr>
                                    <td style="padding:12px 16px; font-size:12px; line-height:1.5; color:#1e3a8a;">
                                        <strong>Accepted Formats:</strong> PDF, JPG, PNG, or WEBP (up to 10 MB per file). You can upload directly from your phone camera or computer.
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0; font-size:11px; line-height:1.6; color:#94a3b8; word-break:break-all;">
                                If the button above does not work, copy and paste this link into your browser:<br>
                                <a href="{{ $uploadUrl }}" style="color:#232754; text-decoration:underline;">{{ $uploadUrl }}</a>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color:#0f172a; padding:20px 32px; text-align:center;">
                            <div style="font-size:12px; font-weight:700; color:#ffffff; letter-spacing:0.5px;">
                                Wright Finder Trans LLC
                            </div>
                            <div style="font-size:11px; color:#94a3b8; margin-top:4px;">
                                Questions? Contact us at
                                <a href="mailto:contact@wrightfindermotors.com" style="color:#fca5a5; text-decoration:none;">contact@wrightfindermotors.com</a>
                            </div>
                            <div style="font-size:10px; color:#64748b; margin-top:10px;">
                                &copy; {{ date('Y') }} Wright Finder Trans LLC. All rights reserved.
                            </div>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>
