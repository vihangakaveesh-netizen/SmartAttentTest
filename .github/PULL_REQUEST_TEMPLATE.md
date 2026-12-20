## Change Request Summary

<!-- One or two sentences: what changes and who is affected. Link the ticket / issue. -->

**Ticket / Issue:** 

## Change Type

- [ ] **CR** (Change Request: planned change to existing behaviour or configuration)
- [ ] **Feature** (new capability)
- [ ] **Bugfix** (defect correction)
- [ ] **KTLO** (keep-the-lights-on: dependency bumps, maintenance, docs, CI)

**Risk:** [ ] Low  [ ] Medium  [ ] High

## Root Cause / Motivation

<!-- Bugfix: what failed, why, and how this change prevents it. CR / Feature: the reason. -->

## Impact Assessment

- [ ] **QR token format or TTL** (`backend/src/common/qr-token.ts`) — projectors and scanners must be deployed together
- [ ] Geofence or proxy-detection rules (`attendance.service.ts`, `MAX_SCANS_PER_IP`)
- [ ] Prisma schema (`backend/prisma/schema.prisma`)
- [ ] Roles / guards (`STUDENT`, `TEACHER`, `ADMIN`)
- [ ] Service worker caching (`frontend/public/sw.js`) — must never cache `/api/*`
- [ ] New or changed environment variables (documented in `backend/.env.example` / `frontend/.env.example` / `render.yaml`)
- [ ] Change targets `main` (NestJS + React), not `legacy-php`

## Automated Validation Checklist

- [ ] **Unit tests:** `cd backend && npm test` passes (Jest)
- [ ] **Builds:** `cd backend && npm run build` and `cd frontend && npm run build` pass
- [ ] **Postman / API validation:** `npx newman run postman/smartattend.postman_collection.json --env-var "baseUrl=http://localhost:3000"` passes (tampered token, geofence, duplicate and role checks)
- [ ] **Security / secrets:** Gitleaks CI job green; no `.env`, `JWT_SECRET` or `QR_HMAC_SECRET` committed
- [ ] **Observability:** `GET /health` returns `{"status":"ok","database":"up"}`; `GET /metrics` returns p50/p95; Swagger at `/api/docs` loads

## Evidence

<!-- Screenshots, Newman summary, or log excerpts. -->

## Rollback Plan

<!-- Fill in the exact steps for this change. Defaults: -->

1. **API (Render):** roll back to the previous deploy (Deploys → Rollback), or `git revert <sha>` and push.
2. **Database (Neon):** the container runs `prisma db push` on start, so schema changes apply automatically and are not versioned. Before a destructive change, create a Neon branch and record it here: . Rolling back code does not roll back the schema.
3. **Frontend (Vercel):** promote the previous production deployment. Users with the PWA installed pick up the old shell on next navigation (network-first).
4. **Secrets:** rotating `QR_HMAC_SECRET` invalidates all live QR codes within 120 s; announce before rotating.
5. **Verify after rollback:** `/health` ok, Newman suite green.

## Post-Deployment Verification

- [ ] Demo Teacher projector shows a rotating QR; Demo Student scan succeeds on a phone
- [ ] portfolio-hub status badge shows `UP`
