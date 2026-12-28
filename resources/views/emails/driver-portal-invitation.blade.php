<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $actionLabel }} - Wright Finder Trans LLC</title>
</head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family:'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f1f5f9; padding:28px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width:600px; width:100%; background-color:#ffffff; border-radius:20px; overflow:hidden; box-shadow:0 10px 25px rgba(15,23,42,0.08); border:1px solid #e2e8f0;">
                    <!-- Vivid Red Brand Header -->
                    <tr>
                        <td style="background-color:#fd2a29; padding:26px 32px;">
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                                <tr>
                                    <td valign="middle">
                                        <div style="font-size:18px; font-weight:900; letter-spacing:1.2px; color:#ffffff; text-transform:uppercase;">
                                            WRIGHT FINDER TRANS LLC
                                        </div>
                                        <div style="font-size:11px; font-weight:600; letter-spacing:1.3px; color:#fee2e2; text-transform:uppercase; margin-top:4px;">
                                            Driver Portal Access &amp; Login Invitation
                                        </div>
                                    </td>
                                    <td align="right" valign="middle">
                                        <span style="display:inline-block; background-color:rgba(0,0,0,0.22); color:#ffffff; font-size:11px; font-weight:700; padding:6px 12px; border-radius:999px; border:1px solid rgba(255,255,255,0.25);">
                                            {{ $driver->driver_uid }}
                                        </span>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Deep Navy Accent Strip -->
                    <tr>
                        <td style="background-color:#232754; padding:12px 32px; color:#ffffff; font-size:12px; font-weight:700;">
                            <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background-color:#34d399; margin-right:8px; vertical-align:middle;"></span>
                            {{ $actionLabel }}
                        </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                        <td style="padding:32px;">
                            <h1 style="margin:0 0 12px 0; font-size:22px; font-weight:800; color:#0f172a;">
                                Hello {{ $driver->full_legal_name }},
                            </h1>

                            <p style="margin:0 0 20px 0; font-size:14px; line-height:1.65; color:#475569;">
                                Your dedicated <strong>Wright Finder Trans Driver Portal</strong> account is ready. Use the credentials below to securely view your profile, documents, assigned vehicle, loads, earnings, payments, notifications, inbox, and log GPS-tracked trip expenses.
                            </p>

                            <!-- Credentials Card -->
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f8fafc; border:1px solid #cbd5e1; border-radius:14px; margin-bottom:22px;">
                                <tr>
                                    <td style="padding:18px 20px;">
                                        <div style="font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#64748b; margin-bottom:10px;">
                                            Your Driver Portal Credentials
                                        </div>
                                        <div style="font-size:13px; color:#0f172a; margin-bottom:6px;">
                                            <strong>Driver ID:</strong> <span style="color:#232754;">{{ $driver->driver_uid }}</span>
                                        </div>
                                        <div style="font-size:13px; color:#0f172a; margin-bottom:6px;">
                                            <strong>Username:</strong> <code style="background:#e2e8f0; padding:2px 8px; border-radius:6px; font-weight:700;">{{ $account->username }}</code>
                                        </div>
                                        <div style="font-size:13px; color:#0f172a; margin-bottom:6px;">
                                            <strong>Email:</strong> {{ $account->email }}
                                        </div>
                                        @if($plainPassword)
                                            <div style="font-size:13px; color:#0f172a; margin-top:8px;">
                                                <strong>{{ $mustChangePassword ? 'Temporary Password' : 'Password' }}:</strong>
                                                <code style="background:#fef2f2; color:#b91c1c; border:1px solid #fecaca; padding:3px 10px; border-radius:6px; font-weight:800;">{{ $plainPassword }}</code>
                                            </div>
                                        @endif
                                    </td>
                                </tr>
                            </table>

                            @if($mustChangePassword)
                                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#fffbeb; border:1px solid #fde68a; border-radius:12px; margin-bottom:22px;">
                                    <tr>
                                        <td style="padding:12px 16px; font-size:12px; line-height:1.5; color:#92400e;">
                                            <strong>Security Notice:</strong> This is a temporary password. You will be automatically prompted to choose your own private password on your first sign-in.
                                        </td>
                                    </tr>
                                </table>
                            @endif

                            <!-- Login Button -->
                            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:24px;">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $loginUrl }}" target="_blank" style="display:inline-block; background-color:#232754; color:#ffffff; font-size:14px; font-weight:700; text-decoration:none; padding:15px 34px; border-radius:12px; border-bottom:3px solid #fd2a29;">
                                            Sign In to Driver Portal &rarr;
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0; font-size:11px; line-height:1.6; color:#94a3b8; word-break:break-all;">
                                Driver Portal Login Link:<br>
                                <a href="{{ $loginUrl }}" style="color:#232754; text-decoration:underline;">{{ $loginUrl }}</a>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color:#0f172a; padding:20px 32px; text-align:center;">
                            <div style="font-size:12px; font-weight:700; color:#ffffff;">Wright Finder Trans LLC</div>
                            <div style="font-size:11px; color:#94a3b8; margin-top:4px;">Drive Safe. We're Here to Support You.</div>
                            <div style="font-size:10px; color:#64748b; margin-top:8px;">&copy; {{ date('Y') }} Wright Finder Trans LLC. All rights reserved.</div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
