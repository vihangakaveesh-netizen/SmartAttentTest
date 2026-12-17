# SmartAttendTest

A PHP 8.2 and MySQL web app for university QR-code attendance, assignments, lecture materials, notices, and analytics.

## Quick Start (Docker Compose)

```bash
docker compose up --build
```

Open `http://localhost:8081` (auto-redirects to `/main/login/login.php`; health check at `/main/health.php`).

## Free Cloud Deployment (Render + TiDB Cloud / Aiven Free MySQL)

1. **MySQL Database (Free Tier):** Create a free MySQL database on **TiDB Cloud Serverless** or **Aiven**, create database `smartattendtest`, and import `new database`.
2. **Render (Free Docker Web Service):** Deploy using `render.yaml` (`healthCheckPath: /main/health.php`).
3. **Environment Variables:** Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, and `DB_SSL=true`.
