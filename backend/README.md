# SmartAttend Backend (NestJS + Prisma + PostgreSQL)

Rewrite of the original PHP app (preserved on the `legacy-php` branch).

## Run locally

```bash
cp .env.example .env      # then set DATABASE_URL, JWT_SECRET, QR_HMAC_SECRET
npm install               # also runs `prisma generate`
npm run db:push           # creates tables in PostgreSQL
npm run start:dev
```

Swagger UI: `http://localhost:3000/api/docs`

## Demo accounts

Created at startup when `DEMO_SEED_ENABLED=true` (password from `DEMO_PASSWORD`):

| Role | Email |
|---|---|
| Teacher | `teacher@demo.smartattend.app` |
| Student | `student@demo.smartattend.app` |
| Admin | `admin@demo.smartattend.app` |

## Endpoints

| Method | Path | Roles |
|---|---|---|
| POST | `/api/auth/register` (always creates a STUDENT) | public |
| POST | `/api/auth/login` | public |
| GET | `/api/modules` | any authenticated |
| POST | `/api/sessions` | TEACHER, ADMIN |
| GET | `/api/sessions/:id` | owner TEACHER, ADMIN |
| GET | `/api/sessions/:id/qr-token` (HMAC-SHA256, 120 s TTL) | owner TEACHER, ADMIN |
| POST | `/api/attendance/scan` (HMAC, expiry, duplicate, Haversine geofence, proxy flagging) | STUDENT |
| GET | `/api/attendance/export.csv` (Power BI) | TEACHER, ADMIN |
| GET | `/health`, `/version`, `/metrics` | public |

## Proxy flagging

A scan is flagged (`flaggedProxy = true`) when another student in the same session used the same `deviceId`
(both records are flagged), or when more than `MAX_SCANS_PER_IP` scans in a session share one IP.

## Tests

```bash
npm test
npm run build
```
