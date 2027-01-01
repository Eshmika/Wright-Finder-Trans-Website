<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset Your Password — {{ $portalName }}</title>
</head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#0f172a;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9; padding:32px 16px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px; background-color:#ffffff; border-radius:20px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 8px 24px rgba(15,23,42,0.08);">
                    {{-- Vivid Red Brand Header --}}
                    <tr>
                        <td style="background-color:#fd2a29; padding:24px 28px; color:#ffffff;">
                            <div style="font-size:18px; font-weight:900; letter-spacing:1.2px; text-transform:uppercase;">
                                WRIGHT FINDER TRANS LLC
                            </div>
                            <div style="font-size:12px; opacity:0.9; margin-top:4px;">
                                {{ $portalName }} &mdash; Password Reset Request
                            </div>
                        </td>
                    </tr>

                    {{-- Deep Navy Accent Bar --}}
                    <tr>
                        <td style="background-color:#232754; padding:12px 28px; color:#ffffff; font-size:12px;">
                            <strong>Account:</strong> {{ $recipientName }}
                            @if($username)
                                &nbsp;&bull;&nbsp; <strong>Username:</strong> {{ $username }}
                            @endif
                        </td>
                    </tr>

                    {{-- Body --}}
                    <tr>
                        <td style="padding:28px;">
                            <p style="margin:0 0 14px 0; font-size:15px; font-weight:700; color:#0f172a;">
                                Hello {{ $recipientName }},
                            </p>

                            <p style="margin:0 0 20px 0; font-size:13.5px; line-height:1.65; color:#334155;">
                                We received a request to reset the password for your <strong>{{ $portalName }}</strong> account. Click the button below to choose a new password.
                            </p>

                            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:22px;">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $resetUrl }}" style="display:inline-block; background-color:#fd2a29; color:#ffffff; text-decoration:none; font-size:14px; font-weight:800; padding:14px 32px; border-radius:12px;">
                                            Reset My Password &rarr;
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <div style="background-color:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:14px 16px; margin-bottom:18px; font-size:12px; color:#334155; line-height:1.55;">
                                <strong>Security Notice:</strong> This password reset link will expire in <strong>{{ $expireMinutes }} minutes</strong>. If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.
                            </div>

                            <p style="margin:0 0 6px 0; font-size:11.5px; color:#64748b;">
                                If the button does not work, copy and paste this link into your browser:
                            </p>
                            <p style="margin:0; font-size:11.5px; word-break:break-all; color:#232754;">
                                <a href="{{ $resetUrl }}" style="color:#232754;">{{ $resetUrl }}</a>
                            </p>
                        </td>
                    </tr>

                    {{-- Footer --}}
                    <tr>
                        <td style="background-color:#f8fafc; border-top:1px solid #e2e8f0; padding:16px 28px; text-align:center; font-size:11px; color:#64748b;">
                            &copy; {{ date('Y') }} Wright Finder Trans LLC &bull; Secure Account Recovery
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
