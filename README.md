# SmartAttend

**QR attendance that resists screenshots and proxy sign-ins: the projected QR code is HMAC-signed and rotates every two minutes, and the server checks that each student is inside the classroom geofence.**

![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-19_PWA-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Jest](https://img.shields.io/badge/Tests-Jest-C21325?logo=jest&logoColor=white)
![Security](https://img.shields.io/badge/QR-HMAC--SHA256-555555)

> **Live Demo:** Deploying Soon (React PWA on Vercel + NestJS Docker on Render + Neon PostgreSQL). The free Render API sleeps when idle, so the first sign-in may take about 30 seconds.

## 1-Click Demo Credentials

The login screen has **1-Click Demo Teacher**, **1-Click Demo Student** and **1-Click Demo Admin** buttons. Accounts and two modules (`CS101`, `IT202`) are created at startup when `DEMO_SEED_ENABLED=true`.

| Role | Email | Password | Sees |
|---|---|---|---|
| Teacher | `teacher@demo.smartattend.app` | `Demo@12345` | Create session, projector mode with rotating QR, live attendee count |
| Student | `student@demo.smartattend.app` | `Demo@12345` | Webcam QR scanner with geolocation |
| Admin | `admin@demo.smartattend.app` | `Demo@12345` | Analytics, Power BI CSV export, projector mode |

The password comes from `DEMO_PASSWORD` (backend) and `VITE_DEMO_PASSWORD` (frontend); they must match.

**15-second tour:** Demo Teacher → start a session (uses your location, or a Colombo fallback) → watch the QR rotate. On a phone, Demo Student → scan it. Demo Admin → analytics and CSV export.

## Before → After Migration Story

| | Before (`legacy-php` branch) | After (`main`, `backend/` + `frontend/`) |
|---|---|---|
| Backend | PHP 8.2 on Apache, page scripts | NestJS 10 modules with guards, DTOs and `class-validator` |
| Database | MySQL (TiDB / Aiven), raw `mysqli` queries | PostgreSQL (Neon) with a typed Prisma schema |
| UI | Server-rendered PHP pages | React 19 + Vite PWA (installable, app-shell caching) |
| QR | HMAC-SHA256 token in a generated QR image | HMAC-SHA256 token with 120s expiry, rendered client-side and rotated 5s before expiry |
| Anti-cheating | Rotating HMAC QR | Rotating HMAC QR **plus** server-side Haversine geofence (default 100 m) and proxy flags for shared device ids or more than `MAX_SCANS_PER_IP` scans from one IP |
| Auth | PHP sessions + CSRF tokens | JWT bearer tokens + role guards (`STUDENT`, `TEACHER`, `ADMIN`) |
| Ops | `/main/health.php` | `/health`, `/version`, `/metrics`, Swagger at `/api/docs` |

**Scope note:** the rewrite covers the attendance core (sessions, rotating QR, scanning, geofencing, analytics export). The legacy LMS features (assignments, lecture materials, notices, PHPMailer email) were not ported and remain on `legacy-php`. The PHP sources, root `Dockerfile` and root `docker-compose.yml` are still present on `main` for reference; the Phase 2 API builds from `backend/Dockerfile` (used by `render.yaml`).

## Architecture

```mermaid
flowchart LR
    subgraph Vercel["Vercel: React 19 PWA"]
        T["Teacher projector<br/>qrcode.react"]
        S["Student scanner<br/>html5-qrcode + Geolocation API"]
        A["Admin analytics<br/>Recharts"]
        SW["Service worker<br/>app shell only, never caches /api"]
    end
    subgraph Render["Render Docker: NestJS 10"]
        G["JWT + Roles guards<br/>Throttler 120/min, auth 20/min"]
        SES["SessionsModule<br/>GET /api/sessions/:id/qr-token"]
        ATT["AttendanceModule<br/>verify HMAC, Haversine,<br/>proxy flags, CSV export"]
        OPS["HealthModule<br/>/health, /version, /metrics"]
    end
    DB[("Neon PostgreSQL<br/>Prisma: User, CourseModule,<br/>AttendanceSession, AttendanceRecord")]
    T -->|"fetch new token before expiry"| G
    S -->|"POST /api/attendance/scan<br/>token + lat/lng + deviceId"| G
    A -->|"GET /api/attendance/export.csv"| G
    G --> SES
    G --> ATT
    SES --> DB
    ATT --> DB
    OPS --> DB
```

## Key Engineering Decisions & Trade-offs

- **Signed, short-lived QR tokens.** A token is `base64url(payload).hex(HMAC-SHA256)` with session id, expiry and a random nonce, verified with `timingSafeEqual`. A screenshot shared to a friend stops working within 120 seconds. A shorter TTL would be stricter but makes slow phone cameras fail more often.
- **The geofence is checked on the server.** The client sends coordinates and the API computes Haversine distance to the session location. Browser geolocation can still be spoofed, so this raises the cost of cheating rather than preventing it, which is why proxy flags exist as a second signal.
- **Flag, don't block, suspected proxies.** Shared device ids and too many scans from one IP mark records `flaggedProxy` with a reason instead of rejecting them. Campus Wi-Fi puts many honest students behind one IP, so blocking would cause false rejections; a teacher reviews flags in the export instead.
- **One record per student per session.** A unique `(sessionId, studentId)` index makes duplicate scans return `409`, even under concurrent requests.
- **`/health` always returns HTTP 200 while the process is up**, with `status: degraded` if the database is down. Render and portfolio-hub can tell "process running" from "database down" without Render restart-looping the container during a Neon cold start.
- **Schema via `prisma db push` on container start.** This avoids a migrations folder for a single-schema demo; a production system would switch to `prisma migrate deploy`.

## Local Quick Start

```bash
docker run -d --name sa-pg -e POSTGRES_PASSWORD=change-me -e POSTGRES_DB=smartattend -p 5432:5432 postgres:16-alpine
cd backend && cp .env.example .env && npm install && npm run db:push && npm run start:dev    # :3000
cd frontend && cp .env.example .env && npm install && npm run dev                             # :5173
```

Camera and geolocation need a secure context: `localhost` works on the same machine; scanning from a phone needs the HTTPS deployment.

## API & Observability Endpoints

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /health` | public | `{status: ok \| degraded, database: up \| down}` |
| `GET /version` | public | Name, version, Render git commit |
| `GET /metrics` | public | Uptime, request count, 5xx count, p50/p95 latency (JSON) |
| `GET /api/docs` | public | Swagger UI |
| `POST /api/auth/login`, `/api/auth/register` | public | JWT issue (20 requests/min) |
| `GET /api/modules` | any user | Course modules |
| `POST /api/sessions`, `GET /api/sessions/:id` | teacher/admin | Create and read sessions |
| `GET /api/sessions/:id/qr-token` | teacher/admin | Fresh signed QR token |
| `POST /api/attendance/scan` | student | Verify token, geofence, record |
| `GET /api/attendance/export.csv` | teacher/admin | Power BI-ready CSV |

## Tests

```bash
cd backend && npm test && npm run build     # Jest
cd frontend && npm run build
```

CI runs Gitleaks, backend tests and build, the frontend build, and a Docker build of `backend/`.

## Free Cloud Deployment (Render + Neon + Vercel)

1. **Neon:** create a database and copy the **direct** (non-pooled) connection string, because the container runs `prisma db push` on start.
2. **Render:** deploy `render.yaml`. Set `DATABASE_URL` and `CORS_ORIGINS` (your Vercel origin). `JWT_SECRET` and `QR_HMAC_SECRET` are generated by Render.
3. **Vercel:** import `frontend/`, set `VITE_API_URL` to the Render URL and `VITE_DEMO_PASSWORD` to match `DEMO_PASSWORD`.
