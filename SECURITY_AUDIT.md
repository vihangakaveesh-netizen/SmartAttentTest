# Security & Operations Audit

## Completed Hardening
1. **Centralized Database Configuration (`main/db.php`):** Replaced hardcoded `localhost`/`root` credentials across 19 PHP files under `main/Management/`, `main/Student/`, and `main/Teacher/` with `getDbConnection()`.
2. **TLS/SSL Database Connections:** Added `DB_SSL=true` support (`MYSQLI_CLIENT_SSL`) for cloud MySQL providers (TiDB Cloud Serverless, Aiven).
3. **HMAC-SHA256 Rotating QR Tokens (`main/security.php`):** `generate-qr-code.php` signs every session QR with `iat`, `exp` (120s TTL), `nonce`, and `sig`; `process-qr-scan.php` verifies signature via `hash_equals()` and rejects expired or forged QR payloads.
4. **Bcrypt Password Verification & Transparent Migration (`main/login/login.php`):** Supports `password_verify()` with `PASSWORD_BCRYPT` and automatically upgrades legacy plaintext passwords on sign-in alongside `session_regenerate_id(true)`.
5. **Security Headers & Power BI CSV Export:** Added `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, and `main/api/export_attendance.php`.

## Next Security Roadmap
- Migrate remaining `mysqli` queries to PDO prepared statements.
