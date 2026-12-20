# SmartAttend Frontend (React 19 + TypeScript + Vite PWA)

Installable PWA for the SmartAttend NestJS API in `../backend`.

| Role | View |
|---|---|
| Teacher | **Projector mode:** create a session (module, title, classroom coordinates, radius), show a QR code that rotates before each 120 s HMAC-SHA256 token expires, countdown bar, live check-in count |
| Student | **Scanner mode:** webcam QR scanner (`html5-qrcode`) with a paste-token fallback; browser geolocation is captured at submit time and the server returns the geofence pass/fail distance |
| Admin | **Analytics:** verified attendance rate per module (Recharts), flagged proxy scans table, Power BI CSV export. Admins can also open projector mode |

## Quick start

```bash
cp .env.example .env    # set VITE_API_URL to the backend URL
npm install
npm run dev             # http://localhost:5173
npm run build           # type-check + production build to dist/
```

The backend must allow the frontend origin in `CORS_ORIGINS`. The 1-click demo buttons sign in as `teacher@`, `student@` and `admin@demo.smartattend.app` using `VITE_DEMO_PASSWORD`, which must match the backend `DEMO_PASSWORD`.

To try the full flow on one machine, open the Teacher view in one browser profile, use **Use my current location**, create a session, then sign in as the Demo Student in another profile. Scan the QR with the webcam or paste it with **Copy token**.

## Environment variables

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL without `/api`, e.g. `https://smartattend-api.onrender.com` |
| `VITE_DEMO_PASSWORD` | Public demo password for the 1-click buttons (empty disables auto sign-in) |

## Deploy (Vercel)

Set the project root to `frontend/`, framework preset **Vite**, and add the variables above. `vercel.json` handles SPA rewrites and sets a `no-cache` header on `sw.js`.

## PWA notes

- `public/manifest.json` and `public/sw.js` make the app installable. The service worker caches the app shell only and never intercepts API calls.
- Camera and geolocation access need HTTPS (or `localhost`).
