# Security & Operations Audit

## Completed Hardening
1. **Centralized Database Configuration (`main/db.php`):** Replaced hardcoded `localhost`/`root` credentials across 19 PHP files under `main/Management/`, `main/Student/`, and `main/Teacher/` with `getDbConnection()`.
2. **TLS/SSL Database Connections:** Added `DB_SSL=true` support (`MYSQLI_CLIENT_SSL`) for cloud MySQL providers (TiDB Cloud Serverless, Aiven).
3. **Containerized Runtime (`Dockerfile`):** Isolated PHP 8.2 Apache runtime with explicit writable upload directories and dynamic `$PORT` binding.

## Next Security Roadmap
- Migrate remaining `mysqli` queries to PDO prepared statements.
- Add HMAC-SHA256 signed rotating QR tokens (30-second TTL) and server-side Haversine geofence validation.
