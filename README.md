# ReferralBridge

ReferralBridge is a healthcare referral coordination prototype built as an npm workspaces monorepo (`packages/shared`, `apps/api`, `apps/web`).

> **Current Scope (RB-003):** Specification-aligned PostgreSQL / Prisma 6.19.3 relational database schema, authoritative shared domain contracts and status-transition policy in `packages/shared`, deterministic idempotent demo seed data, and a safe, demo-scoped reset workflow. Authentication (RB-004), referral status-transition API endpoints, offline synchronization endpoints, and additional frontend workflow screens are intentionally deferred to upcoming tasks.

---

## Architecture

* **`packages/shared`** — Single authoritative source of truth for domain constants (`ROLES`, `REFERRAL_STATUSES`, `URGENCY_LEVELS`, `REFERRAL_EVENT_TYPES`, `CONSENT_STATUSES`, `AUDIT_RESULTS`), DTO contracts, Zod validation schemas, the `TRANSITIONS` policy table, and `canTransition(role, from, to)`.
* **`apps/api`** — Node.js + Express + TypeScript backend with Prisma ORM (`prisma` + `@prisma/client` `6.19.3`), deterministic demo seeding (`src/db/demoSeed.ts`, `prisma/seed.ts`), and guarded demo reset (`prisma/resetDemo.ts`).
* **`apps/web`** — React 19 + TypeScript + Vite + Tailwind CSS v4 frontend aligned with `@referralbridge/shared` domain types.
* **Database** — PostgreSQL hosted on **Neon**, accessed via **Prisma ORM** (`DATABASE_URL` pooled runtime connection + `DIRECT_URL` direct migration connection).

---

## Database Architecture & Entity Relationships

All tables use UUID primary keys and PostgreSQL foreign keys:

```text
Facility 1──* Department (unique: [facilityId, name])
Facility 1──* User
Department 1──* User
Facility 1──* Referral (senderFacilityId, receiverFacilityId)
Department 1──* Referral (requestedDepartmentId, optional)
PatientReference 1──* Referral (patientReferenceId)
User 1──* Referral (createdBy, assignedTo)
Referral 1──* ReferralEvent (unique: clientEventId; index: [referralId, serverCreatedAt])
Referral 1──0..1 Feedback (unique: referralId)
Referral 1──* ConsentRecord
PatientReference 1──* ConsentRecord
User 1──* SyncEvent (unique: clientEventId)
User 0..1──* AuditLog (actorUserId, optional; index: [entityType, entityId, createdAt])
Facility 0..1──* AuditLog (facilityId, optional)
```

### Models & Key Constraints

1. **`Facility`**: `id` (UUID PK), `name`, `facilityType`, `phone?`, `address?`, `active`, `createdAt`.
2. **`Department`**: `id` (UUID PK), `facilityId` (FK), `name`, `serviceType`, `active`, `createdAt`. Unique `[facilityId, name]`.
3. **`User`**: `id` (UUID PK), `authUserId` (unique UUID), `facilityId?`, `departmentId?`, `fullName`, `role` (`Role`), `active`, `createdAt`.
4. **`PatientReference`**: `id` (UUID PK), `healthIdReference` (unique), `displayName`, `phoneMasked?`, `identitySource` (default `MOCK_HEALTH_ID`), `verificationStatus` (default `DEMO_VERIFIED`), `createdAt`. Synthetic mock identity only.
5. **`Referral`**: `id` (UUID PK), `publicReferralId` (unique), `patientReferenceId` (FK), `senderFacilityId` (FK), `receiverFacilityId` (FK), `requestedDepartmentId?` (FK), `requestedService`, `urgency` (`Urgency`), `shortReason`, `safetyWarning?`, `consentStatus`, `status` (`ReferralStatus`, default `DRAFT`), `appointmentStart?`, `appointmentEnd?`, `ticketNumber?`, `clarificationReason?`, `rejectionReason?`, `createdBy` (FK), `assignedTo?` (FK), `createdAt`, `updatedAt`, `version` (default `1`). Indexes: `[receiverFacilityId, status]`, `[senderFacilityId, status]`, `[patientReferenceId]`.
6. **`ReferralEvent`**: `id` (UUID PK), `clientEventId` (unique), `referralId` (FK), `eventType` (`ReferralEventType`), `fromStatus?` (`ReferralStatus`), `toStatus` (`ReferralStatus`), `note?`, `metadata` (JSON), `createdBy` (FK), `deviceId?`, `clientCreatedAt?`, `serverCreatedAt`, `eventVersion`. Index: `[referralId, serverCreatedAt]`.
7. **`Feedback`**: `id` (UUID PK), `referralId` (unique FK), `summary`, `followUpRequired`, `followUpInstruction?`, `createdBy` (FK), `createdAt`.
8. **`ConsentRecord`**: `id` (UUID PK), `referralId` (FK), `patientReferenceId` (FK), `purpose`, `status`, `recordedBy` (FK), `recordedAt`, `note?`.
9. **`SyncEvent`**: `id` (UUID PK), `clientEventId` (unique), `userId` (FK), `deviceId`, `eventType`, `payload` (JSON, bounded in Zod validation to 16 KB), `clientCreatedAt`, `receivedAt?`, `syncStatus`, `conflictReason?`, `createdAt`.
10. **`AuditLog`**: `id` (UUID PK), `actorUserId?` (FK), `facilityId?` (FK), `action`, `entityType`, `entityId?`, `result` (`SUCCESS | DENIED | FAILED`), `ipAddress?`, `deviceId?`, `createdAt`, `metadata` (JSON). Index: `[entityType, entityId, createdAt]`.

---

## Authoritative Domain Contract

### Roles (7)

* `SENDER_CLINICIAN`
* `SENDER_OFFICER`
* `RECEIVING_DESK`
* `DEPARTMENT_WORKER`
* `MANAGER`
* `PATIENT`
* `ADMIN`

### Referral Statuses (12)

* `DRAFT` (initial status)
* `SENT`
* `RECEIVED`
* `NEEDS_CLARIFICATION`
* `REJECTED`
* `ACCEPTED`
* `SCHEDULED`
* `PATIENT_ARRIVED`
* `IN_PROGRESS`
* `COMPLETED`
* `FEEDBACK_SENT`
* `CLOSED`

### Urgency Levels (2)

* `ROUTINE`
* `URGENT`

### Referral Event Types (13)

`REFERRAL_CREATED`, `REFERRAL_RECEIVED`, `ACCEPTED`, `NEEDS_CLARIFICATION`, `REJECTED`, `SCHEDULED`, `PATIENT_ARRIVED`, `IN_PROGRESS`, `SAMPLE_COLLECTED`, `RESULT_READY`, `COMPLETED`, `FEEDBACK_SENT`, `CLOSED`.

> **Note:** `SAMPLE_COLLECTED` and `RESULT_READY` are event types only, never referral statuses.

### Consent Concepts (Partial — See Unresolved Questions)

* `RECORDED`
* `EMERGENCY_PROCESS`

### Status-Transition Policy (`canTransition(role, from, to)`)

Implemented in `packages/shared/src/constants/transitions.ts`:

| Role(s) | From | To |
| --- | --- | --- |
| `SENDER_CLINICIAN` | `DRAFT` | `SENT` |
| `RECEIVING_DESK` | `SENT` | `RECEIVED` |
| `RECEIVING_DESK` | `SENT` | `NEEDS_CLARIFICATION` |
| `RECEIVING_DESK` | `SENT` | `REJECTED` |
| `RECEIVING_DESK` | `SENT` | `ACCEPTED` |
| `RECEIVING_DESK` | `ACCEPTED` | `SCHEDULED` |
| `DEPARTMENT_WORKER` | `SCHEDULED` | `PATIENT_ARRIVED` |
| `DEPARTMENT_WORKER` | `PATIENT_ARRIVED` | `IN_PROGRESS` |
| `DEPARTMENT_WORKER` | `IN_PROGRESS` | `COMPLETED` |
| `RECEIVING_DESK`, `DEPARTMENT_WORKER` | `COMPLETED` | `FEEDBACK_SENT` |
| `SENDER_CLINICIAN`, `SENDER_OFFICER` | `FEEDBACK_SENT` | `CLOSED` |

All other `(role, from, to)` combinations return `false`.

---

## Installation & Verification Commands

Run from `ReferralBridge/`:

```bash
npm install
npm run prisma:validate
npm run prisma:generate
npm run build
npm run typecheck
npm test
```

---

## Prisma Migrations

1. Configure `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) in `.env` (never commit `.env`).
2. Check migration status and apply checked-in migrations:

```bash
# Check status against configured database
npx prisma migrate status --schema=apps/api/prisma/schema.prisma

# Apply checked-in migrations (including RB-003 migration)
npm run prisma:deploy

# Or create/apply new migrations during development
npm run prisma:migrate
```

Checked-in migrations:
* `apps/api/prisma/migrations/20261209000000_init/migration.sql` (preserved untouched)
* `apps/api/prisma/migrations/20261210000000_rb003_spec_aligned_schema/migration.sql` (drops incompatible RB-002 tables/enums and creates all 10 RB-003 tables, enums, indexes, and foreign keys)

---

## Demo Seed & Safe Reset

### Seed Instructions

Seeds the deterministic synthetic demo facilities (`Bahir Demo Health Center`, `Demo Referral Hospital`), department (`Demo Laboratory`), mock patient reference (`Demo Patient A`, `MOCK-FAYDA-100245`), and 5 demo users (`Nurse Hana`, `Reception Dawit`, `Lab Selam`, `Manager Meron`, `Demo Patient A`) using idempotent `upsert` operations:

```bash
npm run prisma:seed
```

Running `npm run prisma:seed` multiple times does not create duplicate records. Referral `RB-2026-0007` is intentionally **not** pre-seeded due to the unresolved specification conflict noted below.

### Reset Instructions & Safeguards

```bash
npm run demo:reset -- --confirm-demo-reset
```

Safeguards enforced in `apps/api/src/db/demoSeed.ts`:
* **Refuses in production**: Aborts if `NODE_ENV`, `APP_ENV`, or `VERCEL_ENV` is `production` (even if the confirmation flag is passed).
* **Requires explicit confirmation flag**: Aborts unless `--confirm-demo-reset` is provided.
* **Requires configured database**: Aborts if `DATABASE_URL` is missing or a placeholder.
* **Strictly scoped deletion**: Never runs `TRUNCATE`, never calls unqualified `deleteMany()`, and never alters `_prisma_migrations`.
* **Exact records deleted and recreated**:
  1. Finds demo-scoped `Referral` rows matching `publicReferralId = 'RB-2026-0007'` or referencing demo facility, department, patient, or user IDs.
  2. Deletes `ConsentRecord`, `Feedback`, and `ReferralEvent` rows linked to those demo referrals or demo patient/users.
  3. Deletes those demo `Referral` rows.
  4. Deletes `SyncEvent` rows for demo users and `AuditLog` rows for demo users/facilities/referrals.
  5. Deletes deterministic demo `User`, `PatientReference`, `Department`, and `Facility` rows.
  6. Re-runs `seedDemoData()` inside the same Prisma transaction to restore the exact deterministic demo baseline.

---

## Unresolved Specification Questions

1. **`NEEDS_CLARIFICATION -> RECEIVED` transition role**: The specification diagram includes `NEEDS_CLARIFICATION -> RECEIVED`, but the allowed-transition list does not specify which role(s) may perform it (`SENDER_CLINICIAN` vs `SENDER_OFFICER` vs `RECEIVING_DESK`). Intentionally omitted from `TRANSITIONS` until clarified.
2. **Demo referral `RB-2026-0007` conflict**: The specification requires `RB-2026-0007`, but conflicts on whether it should be pre-seeded or created live during the demo. Not pre-seeded; database-backed sequence/ID allocator deferred until decision is confirmed.
3. **Truncated consent constraint values**: Only `RECORDED` and `EMERGENCY_PROCESS` are confirmed in the spec; `Referral.consentStatus`, `ConsentRecord.status`, and `ConsentRecord.purpose` remain `String` columns in PostgreSQL so truncated values are not invented.
4. **Other unspecified closed enum sets**: `Facility.facilityType`, `Department.serviceType`, `PatientReference.identitySource`/`verificationStatus` (beyond defaults), `SyncEvent.syncStatus`/`eventType`, and `AuditLog.action`/`entityType` are stored as `String` pending confirmation of any closed value sets.
5. **RB-004 `User` authentication fields**: Custom bcrypt authentication is not yet implemented; additional fields needed for RB-004 (e.g., `email` or `username`, `passwordHash`, `lastLoginAt`, failed-attempt counters) must be confirmed before altering `User`.

---

## Known Limitations

* **No real authentication yet (RB-004)**: `apps/api` still retains temporary `x-demo-role` header isolation on the existing referral routes until RB-004 authentication is implemented.
* **Status transition & sync endpoints deferred**: `TRANSITIONS` and `canTransition` are implemented and verified in `packages/shared`, while status-transition API routes and offline sync endpoints are not yet exposed.
* **Synthetic data only**: Designed strictly for prototype demonstration, not real patient health information (PHI) or real Fayda credentials.
