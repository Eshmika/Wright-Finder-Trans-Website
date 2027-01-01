<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $actionLabel }} — Wright Finder Trans Dispatcher Portal</title>
</head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#0f172a;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9; padding:32px 16px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; background-color:#ffffff; border-radius:20px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 8px 24px rgba(15,23,42,0.08);">
                    <tr>
                        <td style="background-color:#fd2a29; padding:24px 28px; color:#ffffff;">
                            <div style="font-size:18px; font-weight:900; letter-spacing:1.2px; text-transform:uppercase;">
                                WRIGHT FINDER TRANS LLC
                            </div>
                            <div style="font-size:12px; opacity:0.9; margin-top:4px;">
                                {{ $actionLabel }} &mdash; Dedicated Dispatcher Portal
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="background-color:#232754; padding:12px 28px; color:#ffffff; font-size:12px;">
                            <strong>Dispatcher:</strong> {{ $dispatcher->full_legal_name }} &nbsp;&bull;&nbsp;
                            <strong>Dispatcher ID:</strong> {{ $dispatcher->dispatcher_uid }}
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:28px;">
                            <p style="margin:0 0 14px 0; font-size:15px; font-weight:700; color:#0f172a;">
                                Hello {{ $dispatcher->full_legal_name }},
                            </p>

                            <p style="margin:0 0 18px 0; font-size:13.5px; line-height:1.6; color:#334155;">
                                Your dedicated <strong>Wright Finder Trans Dispatcher Portal</strong> login credentials are ready. Use the button and credentials below to sign in and manage your assigned fleet, drivers, loads, and earnings.
                            </p>

                            <div style="background-color:#f8fafc; border:1px solid #cbd5e1; border-radius:14px; padding:18px 20px; margin-bottom:20px; font-size:13px; color:#1e293b;">
                                <div style="margin-bottom:8px;"><strong>Dispatcher ID:</strong> {{ $dispatcher->dispatcher_uid }}</div>
                                <div style="margin-bottom:8px;"><strong>Username:</strong> <span style="color:#232754; font-weight:800;">{{ $account->username }}</span></div>
                                <div style="margin-bottom:8px;"><strong>Email:</strong> {{ $account->email }}</div>
                                @if($plainPassword)
                                    <div>
                                        <strong>{{ $mustChangePassword ? 'Temporary Password:' : 'Password:' }}</strong>
                                        <span style="display:inline-block; background:#fff1f2; border:1px solid #fecdd3; color:#be123c; font-family:monospace; font-size:14px; font-weight:900; padding:3px 10px; border-radius:8px; margin-left:4px;">{{ $plainPassword }}</span>
                                    </div>
                                @endif
                            </div>

                            @if($mustChangePassword)
                                <div style="background-color:#fffbeb; border:1px solid #fde68a; border-radius:12px; padding:12px 16px; margin-bottom:20px; font-size:12px; color:#92400e;">
                                    <strong>First-Login Security:</strong> You will be required to create your own personal password (and optionally customize your username) immediately after signing in.
                                </div>
                            @endif

                            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:18px;">
                                <tr>
                                    <td align="center">
                                        <a href="{{ $loginUrl }}" style="display:inline-block; background-color:#fd2a29; color:#ffffff; text-decoration:none; font-size:14px; font-weight:800; padding:14px 32px; border-radius:12px;">
                                            Sign In to Dispatcher Portal &rarr;
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0; font-size:11.5px; color:#64748b; word-break:break-all;">
                                Portal Sign-In URL: <a href="{{ $loginUrl }}" style="color:#232754;">{{ $loginUrl }}</a>
                            </p>
                        </td>
                    </tr>

                    <tr>
                        <td style="background-color:#f8fafc; border-top:1px solid #e2e8f0; padding:16px 28px; text-align:center; font-size:11px; color:#64748b;">
                            &copy; {{ date('Y') }} Wright Finder Trans LLC &bull; Dispatcher Portal Access
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
