-- RB-003: Replace incorrect RB-002 prototype tables/enums with the
-- specification-aligned ReferralBridge relational schema.
-- Note: Existing RB-002 prototype tables (ReferralEvent, Referral) used TEXT IDs,
-- free-text facilities, and incompatible enums (SUBMITTED, HEALTH_WORKER, etc.)
-- that cannot be cast directly to UUID foreign keys, so they are dropped and
-- recreated cleanly with all 10 specification tables.

-- Drop incompatible RB-002 tables and enums
DROP TABLE IF EXISTS "ReferralEvent";
DROP TABLE IF EXISTS "Referral";
DROP TYPE IF EXISTS "ReferralStatus";
DROP TYPE IF EXISTS "UrgencyLevel";
DROP TYPE IF EXISTS "Gender";
DROP TYPE IF EXISTS "DemoRole";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SENDER_CLINICIAN', 'SENDER_OFFICER', 'RECEIVING_DESK', 'DEPARTMENT_WORKER', 'MANAGER', 'PATIENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('DRAFT', 'SENT', 'RECEIVED', 'NEEDS_CLARIFICATION', 'REJECTED', 'ACCEPTED', 'SCHEDULED', 'PATIENT_ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'FEEDBACK_SENT', 'CLOSED');

-- CreateEnum
CREATE TYPE "Urgency" AS ENUM ('ROUTINE', 'URGENT');

-- CreateEnum
CREATE TYPE "ReferralEventType" AS ENUM ('REFERRAL_CREATED', 'REFERRAL_RECEIVED', 'ACCEPTED', 'NEEDS_CLARIFICATION', 'REJECTED', 'SCHEDULED', 'PATIENT_ARRIVED', 'IN_PROGRESS', 'SAMPLE_COLLECTED', 'RESULT_READY', 'COMPLETED', 'FEEDBACK_SENT', 'CLOSED');

-- CreateEnum
CREATE TYPE "AuditResult" AS ENUM ('SUCCESS', 'DENIED', 'FAILED');

-- CreateTable
CREATE TABLE "Facility" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "facilityType" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Facility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" UUID NOT NULL,
    "facilityId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "serviceType" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "authUserId" UUID NOT NULL,
    "facilityId" UUID,
    "departmentId" UUID,
    "fullName" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PatientReference" (
    "id" UUID NOT NULL,
    "healthIdReference" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "phoneMasked" TEXT,
    "identitySource" TEXT NOT NULL DEFAULT 'MOCK_HEALTH_ID',
    "verificationStatus" TEXT NOT NULL DEFAULT 'DEMO_VERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PatientReference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Referral" (
    "id" UUID NOT NULL,
    "publicReferralId" TEXT NOT NULL,
    "patientReferenceId" UUID NOT NULL,
    "senderFacilityId" UUID NOT NULL,
    "receiverFacilityId" UUID NOT NULL,
    "requestedDepartmentId" UUID,
    "requestedService" TEXT NOT NULL,
    "urgency" "Urgency" NOT NULL,
    "shortReason" TEXT NOT NULL,
    "safetyWarning" TEXT,
    "consentStatus" TEXT NOT NULL,
    "status" "ReferralStatus" NOT NULL DEFAULT 'DRAFT',
    "appointmentStart" TIMESTAMP(3),
    "appointmentEnd" TIMESTAMP(3),
    "ticketNumber" TEXT,
    "clarificationReason" TEXT,
    "rejectionReason" TEXT,
    "createdBy" UUID NOT NULL,
    "assignedTo" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralEvent" (
    "id" UUID NOT NULL,
    "clientEventId" TEXT NOT NULL,
    "referralId" UUID NOT NULL,
    "eventType" "ReferralEventType" NOT NULL,
    "fromStatus" "ReferralStatus",
    "toStatus" "ReferralStatus" NOT NULL,
    "note" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdBy" UUID NOT NULL,
    "deviceId" TEXT,
    "clientCreatedAt" TIMESTAMP(3),
    "serverCreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eventVersion" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ReferralEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Feedback" (
    "id" UUID NOT NULL,
    "referralId" UUID NOT NULL,
    "summary" TEXT NOT NULL,
    "followUpRequired" BOOLEAN NOT NULL DEFAULT false,
    "followUpInstruction" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentRecord" (
    "id" UUID NOT NULL,
    "referralId" UUID NOT NULL,
    "patientReferenceId" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "recordedBy" UUID NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncEvent" (
    "id" UUID NOT NULL,
    "clientEventId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "deviceId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "clientCreatedAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3),
    "syncStatus" TEXT NOT NULL,
    "conflictReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "actorUserId" UUID,
    "facilityId" UUID,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "result" "AuditResult" NOT NULL,
    "ipAddress" TEXT,
    "deviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Department_facilityId_name_key" ON "Department"("facilityId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "User_authUserId_key" ON "User"("authUserId");

-- CreateIndex
CREATE UNIQUE INDEX "PatientReference_healthIdReference_key" ON "PatientReference"("healthIdReference");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_publicReferralId_key" ON "Referral"("publicReferralId");

-- CreateIndex
CREATE INDEX "Referral_receiverFacilityId_status_idx" ON "Referral"("receiverFacilityId", "status");

-- CreateIndex
CREATE INDEX "Referral_senderFacilityId_status_idx" ON "Referral"("senderFacilityId", "status");

-- CreateIndex
CREATE INDEX "Referral_patientReferenceId_idx" ON "Referral"("patientReferenceId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferralEvent_clientEventId_key" ON "ReferralEvent"("clientEventId");

-- CreateIndex
CREATE INDEX "ReferralEvent_referralId_serverCreatedAt_idx" ON "ReferralEvent"("referralId", "serverCreatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Feedback_referralId_key" ON "Feedback"("referralId");

-- CreateIndex
CREATE INDEX "ConsentRecord_referralId_recordedAt_idx" ON "ConsentRecord"("referralId", "recordedAt");

-- CreateIndex
CREATE INDEX "ConsentRecord_patientReferenceId_idx" ON "ConsentRecord"("patientReferenceId");

-- CreateIndex
CREATE UNIQUE INDEX "SyncEvent_clientEventId_key" ON "SyncEvent"("clientEventId");

-- CreateIndex
CREATE INDEX "SyncEvent_userId_createdAt_idx" ON "SyncEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SyncEvent_syncStatus_idx" ON "SyncEvent"("syncStatus");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_createdAt_idx" ON "AuditLog"("entityType", "entityId", "createdAt");

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_patientReferenceId_fkey" FOREIGN KEY ("patientReferenceId") REFERENCES "PatientReference"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_senderFacilityId_fkey" FOREIGN KEY ("senderFacilityId") REFERENCES "Facility"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_receiverFacilityId_fkey" FOREIGN KEY ("receiverFacilityId") REFERENCES "Facility"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_requestedDepartmentId_fkey" FOREIGN KEY ("requestedDepartmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralEvent" ADD CONSTRAINT "ReferralEvent_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralEvent" ADD CONSTRAINT "ReferralEvent_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "Referral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_patientReferenceId_fkey" FOREIGN KEY ("patientReferenceId") REFERENCES "PatientReference"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_recordedBy_fkey" FOREIGN KEY ("recordedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncEvent" ADD CONSTRAINT "SyncEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE SET NULL ON UPDATE CASCADE;
