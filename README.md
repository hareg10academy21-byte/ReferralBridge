# ReferralBridge

ReferralBridge is a healthcare referral coordination prototype built as an npm workspaces monorepo (`packages/shared`, `apps/api`, `apps/web`).

> **Current Scope (RB-004):** Email + password authentication (`bcryptjs`), signed JWT sessions stored exclusively in `HttpOnly` cookies (`rb_session`), `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`, server-side role/facility/department authorization middleware, origin/CSRF validation, login rate limiting, and React login/protected-route integration. Full RB-005 referral lifecycle endpoints, `RB-2026-0007` sequence allocation, offline sync, and manager analytics remain deferred.

---

## Architecture

* **`packages/shared`** — Authoritative domain constants (`ROLES`, `REFERRAL_STATUSES`, `URGENCY_LEVELS`, `REFERRAL_EVENT_TYPES`, `CONSENT_STATUSES`, `AUDIT_RESULTS`), DTO contracts (`AuthUserDto`, `ReferralDto`, etc.), Zod schemas (`loginSchema`, `createReferralSchema`, etc.), `TRANSITIONS`, and `canTransition(role, from, to)`.
* **`apps/api`** — Express + TypeScript API with Prisma ORM `6.19.3`, `bcryptjs` password verification, `jsonwebtoken` HS256 sessions, `cookie-parser`, origin/CSRF middleware, fixed-window login rate limiter, and reusable server-side authorization guards (`requireAuth`, `requireRole`, `assertFacilityAccess`, `assertDepartmentAccess`).
* **`apps/web`** — React 19 + TypeScript + Vite + Tailwind CSS v4 frontend using cookie-based `AuthProvider` (`GET /api/me`), `LoginPage`, `ProtectedRoute`, and relative `/api` requests with `credentials: "include"`.
* **Database** — PostgreSQL hosted on **Neon**, accessed via **Prisma ORM** (`DATABASE_URL` pooled runtime connection + `DIRECT_URL` direct migration connection).

---

## Required Environment Variables

Copy `.env.example` to `.env` (never commit `.env` or real secrets):

| Variable | Where | Required | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | API / Prisma | Yes | Neon pooled PostgreSQL connection string (`?sslmode=require`) |
| `DIRECT_URL` | Prisma CLI | Yes | Neon direct (unpooled) connection string for migrations |
| `API_PORT` | API | Local (default `4000`) | Port Express listens on |
| `CLIENT_ORIGIN` | API | Yes (Prod required) | Comma-separated allowed browser origins (no `*` in production) |
| `JWT_SECRET` | API | Yes (Prod `>= 32` chars) | Random cryptographic signing key (`HS256`); startup fails in production if weak/missing |
| `JWT_EXPIRES_IN` | API | Optional (default `8h`) | Explicit JWT session lifetime |
| `DEMO_USER_PASSWORD` | Seed CLI | For seeding only | Initial bcrypt password for demo accounts (`>= 8` chars); never commit or log |
| `ALLOW_DEMO_SEED_IN_PRODUCTION` | Seed CLI | Optional (`false`) | Must remain `false` in production unless explicitly authorized |
| `VITE_API_BASE_URL` | Web | Optional (default `/api`) | Use relative `/api` with Vite dev proxy and Vercel `/api/*` rewrites |

### Deployment Environment Requirements

* **Render (API)**: Set `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` (32+ random bytes), `JWT_EXPIRES_IN=8h`, `CLIENT_ORIGIN=https://<your-vercel-domain>`, and `ALLOW_DEMO_SEED_IN_PRODUCTION=false`. Express sets `app.set('trust proxy', 1)` for Render's reverse proxy.
* **Neon (PostgreSQL)**: Apply checked-in migrations with `DIRECT_URL` configured.
* **Vercel (Frontend)**: Configure `/api/*` rewrite to the Render API base URL (`https://<your-render-service>/api/:path*`) and keep `VITE_API_BASE_URL=/api`. Do **not** set a Render cookie domain; host-only cookies work seamlessly across the Vercel `/api/*` rewrite.

---

## Database Architecture, Migrations & RB-004 User Backfill

### Checked-in Migrations

1. `apps/api/prisma/migrations/20261209000000_init/migration.sql` (preserved untouched)
2. `apps/api/prisma/migrations/20261210000000_rb003_spec_aligned_schema/migration.sql`
3. `apps/api/prisma/migrations/20261210010000_rb004_user_email_password_auth/migration.sql` — removes `authUserId` and adds unique `email` and non-null `passwordHash` on `User` while preserving all foreign keys.

### Handling Existing `User` Rows Before `20261210010000`

The RB-004 migration refuses to fabricate password hashes or delete existing rows. If your target database already contains RB-003 `"User"` rows:

* **Non-production demo database**: Clear demo rows with `npm run demo:reset -- --confirm-demo-reset` (or delete unmigrated demo rows before applying `20261210010000`), then run:
  ```bash
  npm run prisma:deploy
  npm run prisma:seed
  ```
* **Database with non-demo rows to preserve**: Add `"email"` and `"passwordHash"` as nullable columns manually in a maintenance window, populate real emails and `bcryptjs` password hashes out-of-band, enforce `NOT NULL` + `UNIQUE("email")`, drop `"authUserId"`, and mark the migration applied via `prisma migrate resolve --applied`.

### Local Setup & Verification Commands

```bash
npm install
npm run prisma:validate
npm run prisma:generate
npm run prisma:deploy
npm run build
npm run typecheck
npm test
```

---

## Authentication, Cookies & Authorization

### Login / Logout / Session Flow

* **`POST /api/auth/login`**
  * Validates and normalizes `email` (`trim().toLowerCase()`) and `password` with `loginSchema`.
  * Verifies `bcryptjs` password hash (returns generic `401 INVALID_CREDENTIALS` for unknown emails or wrong passwords; returns `403 ACCOUNT_INACTIVE` for inactive accounts).
  * Issues an 8-hour HS256 JWT in an `HttpOnly` cookie named `rb_session`.
  * Sets `Cache-Control: no-store`. Never returns `passwordHash` or `jwt` in JSON.
  * Protected by a fixed-window login rate limiter (10 attempts per 15 minutes per IP + normalized email).
* **`POST /api/auth/logout`**
  * Clears `rb_session` with matching cookie attributes (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production) and `Cache-Control: no-store`.
* **`GET /api/me`**
  * Requires a valid `rb_session` cookie and active database user; returns `{ user: { id, fullName, email, role, facilityId, departmentId } }` with `Cache-Control: no-store`.

### Cookie & Vercel `/api/*` Proxy Configuration

* Cookie attributes: `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `secure: NODE_ENV === 'production'`, and no `domain` attribute.
* Frontend uses relative `/api` paths (`fetch(..., { credentials: 'include' })`) and never stores tokens in `localStorage` or `sessionStorage`.
* State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) enforce origin/CSRF validation via `requireTrustedOrigin` (`Sec-Fetch-Site` check + `Origin`/`Referer` allowlist against `CLIENT_ORIGIN` and effective proxy host).

### Server-Side Authorization Rules

* `x-demo-role` is completely removed and ignored; client-supplied `role`, `createdBy`, or `senderFacilityId` overrides are rejected.
* `requireAuth` resolves the live `User` from PostgreSQL on every request and rejects inactive accounts.
* `requireRole` enforces exact RBAC roles (`SENDER_CLINICIAN` for `POST /api/referrals`).
* Facility and department scope helpers (`requireFacilityAssignment`, `assertFacilityAccess`, `requireDepartmentAssignment`, `assertDepartmentAccess`) deny cross-facility access, cross-department access, and users lacking required assignments.

---

## Demo Account Seeding & Safe Reset

### Demo Accounts

| Name | Email | Role | Facility / Department |
| --- | --- | --- | --- |
| Nurse Hana | `hana.sender@demo.referralbridge.local` | `SENDER_CLINICIAN` | Bahir Demo Health Center |
| Reception Dawit | `dawit.desk@demo.referralbridge.local` | `RECEIVING_DESK` | Demo Referral Hospital |
| Lab Selam | `selam.lab@demo.referralbridge.local` | `DEPARTMENT_WORKER` | Demo Referral Hospital / Demo Laboratory |
| Manager Meron | `meron.manager@demo.referralbridge.local` | `MANAGER` | Demo Referral Hospital |
| Demo Patient A | `patient.a@demo.referralbridge.local` | `PATIENT` | — |

### Team Credential Configuration & Seeding

1. Set `DEMO_USER_PASSWORD` in your local `.env` (or secret manager in staging) to a strong team-shared demo password (`>= 8` characters). Never commit `DEMO_USER_PASSWORD` or share it in source control.
2. Run:
   ```bash
   npm run prisma:seed
   ```
3. Re-running `npm run prisma:seed` updates non-credential metadata only and **never overwrites existing `passwordHash` values**. Seeding is blocked when `NODE_ENV=production` unless `ALLOW_DEMO_SEED_IN_PRODUCTION=true`.

### Safe Demo Reset

```bash
npm run demo:reset -- --confirm-demo-reset
```

Refuses in `production`, requires `--confirm-demo-reset`, deletes only demo-scoped records inside a transaction, preserves `_prisma_migrations`, and re-seeds the deterministic demo baseline (without pre-seeding `RB-2026-0007`).

---

## Testing Protected Endpoints Locally

```bash
# 1. Sign in and store the HttpOnly cookie
curl -i -c cookies.txt -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:5173" \
  -d '{"email":"hana.sender@demo.referralbridge.local","password":"<DEMO_USER_PASSWORD>"}'

# 2. Fetch current session context
curl -i -b cookies.txt http://localhost:4000/api/me

# 3. Access protected referral list
curl -i -b cookies.txt http://localhost:4000/api/referrals

# 4. Sign out
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/auth/logout \
  -H "Origin: http://localhost:5173"
```

---

## Authoritative Domain Contract & Unresolved Questions

* **Roles (7)**: `SENDER_CLINICIAN`, `SENDER_OFFICER`, `RECEIVING_DESK`, `DEPARTMENT_WORKER`, `MANAGER`, `PATIENT`, `ADMIN`.
* **Statuses (12)**: `DRAFT`, `SENT`, `RECEIVED`, `NEEDS_CLARIFICATION`, `REJECTED`, `ACCEPTED`, `SCHEDULED`, `PATIENT_ARRIVED`, `IN_PROGRESS`, `COMPLETED`, `FEEDBACK_SENT`, `CLOSED`.
* **Urgencies (2)**: `ROUTINE`, `URGENT`.
* **Unresolved items (not invented in RB-004)**:
  1. `NEEDS_CLARIFICATION → RECEIVED` transition role authorization.
  2. `RB-2026-0007` pre-seed vs. live creation conflict and concurrency-safe public ID sequence allocator (deferred to RB-005).
  3. Truncated consent / string enum constraint sets (`ConsentStatus`, `Facility.facilityType`, `Department.serviceType`, etc.).
