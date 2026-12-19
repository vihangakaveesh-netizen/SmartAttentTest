<?php
if (!function_exists('sendSecurityHeaders')) {
    function sendSecurityHeaders(): void
    {
        if (!headers_sent()) {
            header('X-Content-Type-Options: nosniff');
            header('X-Frame-Options: SAMEORIGIN');
            header('Referrer-Policy: strict-origin-when-cross-origin');
        }
    }
}

if (!function_exists('getQrHmacSecret')) {
    function getQrHmacSecret(): string
    {
        $secret = getenv('QR_HMAC_SECRET');
        return ($secret !== false && $secret !== '') ? $secret : 'smartattend-dev-hmac-secret-change-in-prod';
    }
}

if (!function_exists('signQrPayload')) {
    function signQrPayload(array $payload, int $ttlSeconds = 120): array
    {
        $now = time();
        $payload['iat'] = $now;
        $payload['exp'] = $now + $ttlSeconds;
        $payload['nonce'] = bin2hex(random_bytes(8));

        $canonical = $payload['module_id'] . '|' . $payload['lab_id'] . '|' . $payload['session_id'] . '|' . $payload['iat'] . '|' . $payload['exp'] . '|' . $payload['nonce'];
        $payload['sig'] = hash_hmac('sha256', $canonical, getQrHmacSecret());
        return $payload;
    }
}

if (!function_exists('verifyQrPayload')) {
    function verifyQrPayload(array $payload): array
    {
        foreach (['module_id', 'lab_id', 'session_id', 'iat', 'exp', 'nonce', 'sig'] as $field) {
            if (!isset($payload[$field]) || $payload[$field] === '') {
                return ['valid' => false, 'error' => 'Invalid or unsigned QR code.'];
            }
        }
        if (time() > (int) $payload['exp']) {
            return ['valid' => false, 'error' => 'QR code has expired. Please scan a fresh session QR.'];
        }
        $canonical = $payload['module_id'] . '|' . $payload['lab_id'] . '|' . $payload['session_id'] . '|' . $payload['iat'] . '|' . $payload['exp'] . '|' . $payload['nonce'];
        $expected = hash_hmac('sha256', $canonical, getQrHmacSecret());
        if (!hash_equals($expected, (string) $payload['sig'])) {
            return ['valid' => false, 'error' => 'QR signature verification failed.'];
        }
        return ['valid' => true, 'error' => null];
    }
}

if (!function_exists('csrf_token')) {
    /**
     * Return the per-session CSRF token, creating it on first use.
     */
    function csrf_token(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }
        if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf_token'];
    }
}

if (!function_exists('csrf_field')) {
    /**
     * Hidden form input carrying the CSRF token (HTML-escaped).
     */
    function csrf_field(): string
    {
        return '<input type="hidden" name="csrf_token" value="'
            . htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') . '">';
    }
}

if (!function_exists('verify_csrf')) {
    /**
     * Constant-time check of a submitted CSRF token against the session token.
     * Reads $_POST['csrf_token'] or the X-CSRF-Token header when no token is passed.
     */
    function verify_csrf(?string $token = null): bool
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }
        if ($token === null) {
            $token = $_POST['csrf_token'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        }
        $expected = $_SESSION['csrf_token'] ?? '';
        if (!is_string($token) || $token === '' || !is_string($expected) || $expected === '') {
            return false;
        }
        return hash_equals($expected, $token);
    }
}

if (!function_exists('verifyPasswordCompatible')) {
    function verifyPasswordCompatible(string $plain, string $stored): bool
    {
        $info = password_get_info($stored);
        if (($info['algo'] ?? 0) !== 0) {
            return password_verify($plain, $stored);
        }
        return hash_equals($stored, $plain);
    }
}

if (!function_exists('needsLegacyUpgrade')) {
    function needsLegacyUpgrade(string $stored): bool
    {
        $info = password_get_info($stored);
        return ($info['algo'] ?? 0) === 0;
    }
}
?>
