<?php
require_once __DIR__ . '/main/security.php';
sendSecurityHeaders();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SmartAttend | QR Attendance System</title>
    <style>
        *, *::before, *::after { box-sizing: border-box; }

        body {
            margin: 0;
            padding: 24px 16px;
            font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
            background: linear-gradient(135deg, #74ebd5 0%, #ACB6E5 100%);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            color: #1f2937;
        }

        .card {
            background: #fff;
            border-radius: 16px;
            box-shadow: 0 10px 24px rgba(0, 0, 0, 0.12);
            padding: 36px 30px;
            width: 100%;
            max-width: 560px;
        }

        h1 {
            margin: 0 0 8px;
            font-size: 1.9rem;
            color: #111827;
        }

        .lead {
            margin: 0 0 24px;
            color: #4b5563;
            line-height: 1.5;
        }

        .features {
            list-style: none;
            padding: 0;
            margin: 0 0 24px;
            display: grid;
            gap: 12px;
        }

        .features li {
            background: #f0f9ff;
            border: 1px solid #bae6fd;
            border-radius: 10px;
            padding: 12px 14px;
            font-size: 0.92rem;
            line-height: 1.45;
            color: #075985;
        }

        .features strong { display: block; color: #0c4a6e; margin-bottom: 2px; }

        .cta {
            display: inline-block;
            width: 100%;
            text-align: center;
            padding: 13px 16px;
            border-radius: 8px;
            background: linear-gradient(135deg, #3fb5a3 0%, #6f7fd6 100%);
            color: #fff;
            font-weight: 600;
            font-size: 1.05rem;
            text-decoration: none;
            transition: opacity 0.2s ease;
        }

        .cta:hover { opacity: 0.9; }

        @media (max-width: 480px) {
            .card { padding: 26px 18px; }
            h1 { font-size: 1.5rem; }
        }
    </style>
</head>
<body>
    <main class="card">
        <h1>SmartAttend</h1>
        <p class="lead">
            QR-based lab attendance for students, teachers and management, built with PHP 8 and MySQL.
        </p>

        <ul class="features">
            <li>
                <strong>Rotating HMAC-signed QR codes</strong>
                Each session QR is signed with HMAC-SHA256 and expires after 120 seconds.
                The teacher view counts down and refreshes the code automatically, so shared screenshots stop working.
            </li>
            <li>
                <strong>Bcrypt password storage</strong>
                Passwords are hashed with Bcrypt. Legacy plain-text accounts are upgraded transparently on their next login.
            </li>
            <li>
                <strong>CSRF-protected sign-in</strong>
                The login form carries a per-session token that is checked in constant time.
            </li>
        </ul>

        <a class="cta" href="main/login/login.php">Sign in</a>
    </main>
</body>
</html>
