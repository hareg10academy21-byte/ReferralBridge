# ReferralBridge

ReferralBridge is a healthcare referral coordination prototype built for a hackathon. It establishes a clean full-stack foundation for tracking patient referrals across sending clinics, receiving hospitals, and laboratory/department teams.

> **Current Scope (RB-002):** Full-stack monorepo foundation, Neon PostgreSQL + Prisma schema, demo role switching, and the initial referral creation & viewing workflow (`SUBMITTED` status + initial `REFERRAL_CREATED` event history). Subsequent workflow stages (hospital accept/reject/clarify, arrival recording, lab updates, and facility feedback) are intentionally deferred to upcoming tasks.

---

## Architecture

ReferralBridge uses an **npm workspaces** monorepo:

* **`apps/web`** — React + TypeScript + Vite single-page application communicating exclusively with the Express REST API over HTTP.
* **`apps/api`** — Node.js + Express + TypeScript REST API using layered separation (`routes` → `controllers` → `services` → `repository` → Prisma ORM) and centralized Zod validation / error handling.
* **`packages/shared`** — Shared TypeScript domain constants (`REFERRAL_STATUSES`, `URGENCY_LEVELS`, `DEMO_ROLES`, `DEMO_ROLE_HEADER`), DTO types, and Zod validation schemas shared between frontend and backend.
* **Database** — PostgreSQL hosted on **Neon**, accessed via **Prisma ORM** (`DATABASE_URL` pooled runtime connection + `DIRECT_URL` direct migration connection).

### Demo Role Simulation (Not Real Authentication)

Role switching in the header (`HEALTH_WORKER`, `HOSPITAL_DESK`, `LAB_STAFF`) sends the explicit `x-demo-role` header, which the backend validates against an allowlist. Currently only `HEALTH_WORKER` is allowed to submit new referrals (`POST /api/referrals`).

**This mechanism is strictly for hackathon demonstration purposes and is not production authentication or authorization.**

---

## Technology Stack

* **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide React, React Hook Form, Zod
* **Backend**: Node.js (v22+), Express, TypeScript, Zod, CORS, dotenv
* **Database & ORM**: PostgreSQL (Neon), Prisma ORM (`prisma` + `@prisma/client` v6)
* **Testing**: Node `node:test` (`packages/shared`), Vitest + Supertest (`apps/api`), Vitest + React Testing Library (`apps/web`)

---

## Folder Structure

```text
ReferralBridge/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── migrations/
│   │   │   └── schema.prisma
│   │   └── src/
│   │       ├── config/          # Env loading & Prisma client health checks
│   │       ├── middleware/      # Demo role isolation, Zod validation, error handler
│   │       ├── modules/
│   │       │   └── referrals/   # Routes, controller, service, repository, tests
│   │       ├── routes/          # Health and API router composition
│   │       ├── utils/           # Error classes and referral code generator
│   │       ├── app.ts
│   │       └── server.ts
│   └── web/
│       └── src/
│           ├── components/      # Reusable UI badges, cards, alerts, empty states
│           ├── features/
│           │   └── referrals/   # Referral API calls, form, list table, timeline
│           ├── hooks/           # Isolated DemoRoleContext
│           ├── layouts/         # Responsive sidebar & header shell
│           ├── lib/             # Centralized fetch client & date formatters
│           ├── pages/           # Overview, List, New Referral, Referral Detail
│           ├── routes/          # React Router configuration
│           └── types/           # Frontend type re-exports
├── packages/
│   └── shared/
│       └── src/
│           ├── constants/       # Statuses, urgencies, demo roles, headers
│           ├── schemas/         # Shared Zod schemas & tests
│           └── types/           # Shared DTO & error contracts
├── .env.example
├── .gitignore
└── package.json
```

---

## Prerequisites

* **Node.js** `>= 22.0.0`
* **npm** `>= 10.0.0`
* A **Neon** PostgreSQL project (for live database persistence)

---

## Installation

From the `ReferralBridge/` repository root:

```bash
npm install
```

Build the shared package and generate the Prisma client:

```bash
npm run build --workspace=@referralbridge/shared
npm run prisma:generate
```

---

## Environment Configuration

Copy `.env.example` to `.env` in the repository root (or `apps/api/.env`) and fill in your values:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/referralbridge?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/referralbridge?sslmode=require"
API_PORT=4000
CLIENT_ORIGIN="http://localhost:5173"
VITE_API_BASE_URL="http://localhost:4000/api"
```

* Never commit `.env` or real credentials to Git.
* If `DATABASE_URL` is omitted or left as a placeholder, the Express API still starts safely, `GET /api/health` reports `database.configured: false`, and persistence routes return HTTP `503 DATABASE_NOT_CONFIGURED`.

---

## Neon Database Setup & Prisma Migrations

1. Create a PostgreSQL database in the [Neon Console](https://console.neon.tech/).
2. Copy the **pooled** connection string into `DATABASE_URL` (ensure `?sslmode=require`).
3. Copy the **direct (unpooled)** connection string into `DIRECT_URL` (used by Prisma CLI for migrations).
4. Apply the initial Prisma migration:

```bash
# Apply existing checked-in migrations to Neon
npm run prisma:deploy

# Or create/apply migrations during active development
npm run prisma:migrate
```

5. Regenerate Prisma Client whenever `apps/api/prisma/schema.prisma` changes:

```bash
npm run prisma:generate
```

---

## Development & Verification Commands

Run from `ReferralBridge/`:

```bash
# Start shared watcher, Express API (port 4000), and Vite web app (port 5173)
npm run dev

# Start individually
npm run dev:api
npm run dev:web

# Typecheck all workspaces
npm run typecheck

# Build all workspaces (shared -> api -> web)
npm run build

# Run tests across all workspaces
npm test
```

---

## API Endpoint Documentation

Base URL (local development): `http://localhost:4000/api`

### `GET /api/health`
Returns API status and safe PostgreSQL connectivity state (no secrets exposed).

* **200 OK**:
```json
{
  "status": "ok",
  "service": "referralbridge-api",
  "timestamp": "2026-12-09T20:00:00.000Z",
  "database": {
    "configured": true,
    "connected": true
  }
}
```

### `POST /api/referrals`
Creates a new referral in `SUBMITTED` status and logs an initial `REFERRAL_CREATED` event inside a Prisma database transaction.

* **Required Header**: `x-demo-role: HEALTH_WORKER`
* **Body**:
  * `patientName` (string, required)
  * `patientAge` (integer `0–130`, optional)
  * `gender` (`FEMALE | MALE | OTHER | PREFER_NOT_TO_SAY`, optional)
  * `referralReason` (string, required)
  * `requestedService` (string, required)
  * `urgency` (`ROUTINE | URGENT | EMERGENCY`, required)
  * `sendingFacility` (string, required)
  * `receivingFacility` (string, required)
  * `clinicalNotes` (string, optional; synthetic demo info only)
* **Responses**:
  * `201 Created` — `{ "referral": { ... } }`
  * `400 Bad Request` — `VALIDATION_ERROR` or `INVALID_DEMO_ROLE`
  * `403 Forbidden` — `DEMO_ROLE_REQUIRED` or `DEMO_ROLE_FORBIDDEN`
  * `503 Service Unavailable` — `DATABASE_NOT_CONFIGURED` or `DATABASE_UNAVAILABLE`

### `GET /api/referrals`
Lists referrals ordered newest-first, plus global summary counts (`total`, `submitted`, `accepted`, `completed`).

* **Optional Query Params**: `search`, `status`, `urgency`
* **200 OK**: `{ "referrals": [...], "summary": { "total": 0, "submitted": 0, "accepted": 0, "completed": 0 } }`

### `GET /api/referrals/:id`
Retrieves a single referral along with its chronological `events` array.

* **200 OK**: `{ "referral": { ..., "events": [...] } }`
* **404 Not Found**: `{ "error": { "code": "REFERRAL_NOT_FOUND", "message": "..." } }`

---

## Current Implementation Limitations

* **Hackathon demo roles only**: Uses `x-demo-role` client selection instead of real authentication/RBAC.
* **Initial lifecycle stage only**: Referrals are created with status `SUBMITTED`. Hospital review actions (accept, reject, request clarification), patient arrival recording, lab/department updates, facility feedback, and final completion transitions are not yet implemented.
* **Synthetic data only**: Designed for prototype demonstration, not real patient health information (PHI).
