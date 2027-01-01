<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Complete &amp; Sign Form W-9 — Wright Finder Trans LLC</title>
</head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#0f172a;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9; padding:32px 16px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; background-color:#ffffff; border-radius:20px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 8px 24px rgba(15,23,42,0.08);">
                    {{-- Vivid Red Brand Header --}}
                    <tr>
                        <td style="background-color:#fd2a29; padding:24px 28px; color:#ffffff;">
                            <div style="font-size:18px; font-weight:900; letter-spacing:1.2px; text-transform:uppercase;">
                                WRIGHT FINDER TRANS LLC
                            </div>
                            <div style="font-size:12px; opacity:0.9; margin-top:4px;">
                                Digital Form W-9 (Rev. March 2024) — Fill &amp; E-Sign Request
                            </div>
                        </td>
                    </tr>

                    {{-- Deep Navy Sub-bar --}}
                    <tr>
                        <td style="background-color:#232754; padding:12px 28px; color:#ffffff; font-size:12px;">
                            <strong>Company:</strong> {{ $company->legal_name }} &nbsp;&bull;&nbsp;
                            <strong>Company ID:</strong> {{ $company->company_uid }}
                        </td>
                    </tr>

                    {{-- Body --}}
                    <tr>
                        <td style="padding:28px;">
                            <p style="margin:0 0 14px 0; font-size:15px; font-weight:700; color:#0f172a;">
                                Hello {{ $company->owner_full_name }},
                            </p>

                            <p style="margin:0 0 16px 0; font-size:13.5px; line-height:1.6; color:#334155;">
                                {{ $customMessage ?: "Wright Finder Trans LLC has sent you IRS Form W-9 (Rev. March 2024) to complete and sign digitally. Once submitted, our team will review and approve your W-9 for compliance." }}
                            </p>

                            <div style="background-color:#f8fafc; border:1px solid #cbd5e1; border-radius:14px; padding:16px 18px; margin-bottom:22px; font-size:13px; color:#1e293b;">
                                <strong>How it works:</strong>
                                <ol style="margin:8px 0 0 18px; padding:0; line-height:1.7;">
                                    <li>Click the button below to open your secure digital Form W-9.</li>
                                    <li>Verify/enter your tax classification, address, and TIN (SSN or EIN).</li>
                                    <li>Draw or type your signature and click <strong>Submit Signed W-9</strong>.</li>
                                </ol>
                            </div>

                            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $signUrl }}" style="display:inline-block; background-color:#fd2a29; color:#ffffff; text-decoration:none; font-size:14px; font-weight:800; padding:14px 30px; border-radius:12px;">
                                            Open, Complete &amp; Sign Form W-9 &rarr;
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0 0 6px 0; font-size:11.5px; color:#64748b;">
                                If the button does not work, copy and paste this secure link into your browser:
                            </p>
                            <p style="margin:0 0 16px 0; font-size:11.5px; word-break:break-all; color:#232754;">
                                <a href="{{ $signUrl }}" style="color:#232754;">{{ $signUrl }}</a>
                            </p>

                            <p style="margin:0; font-size:11.5px; color:#94a3b8;">
                                This secure signing link expires on <strong>{{ $w9->expires_at?->format('F j, Y') }}</strong>.
                            </p>
                        </td>
                    </tr>

                    {{-- Footer --}}
                    <tr>
                        <td style="background-color:#f8fafc; border-top:1px solid #e2e8f0; padding:16px 28px; text-align:center; font-size:11px; color:#64748b;">
                            &copy; {{ date('Y') }} Wright Finder Trans LLC &bull; Secure Compliance Document System
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
