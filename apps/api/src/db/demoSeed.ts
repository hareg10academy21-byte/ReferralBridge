import bcrypt from 'bcryptjs';
import type { Prisma, PrismaClient } from '@prisma/client';
import { normalizeEmail, type Role } from '@referralbridge/shared';

/**
 * Stable deterministic UUIDs for RB-003 / RB-004 demo entities.
 * Kept strictly synthetic for demonstration purposes.
 */
export const DEMO_SEED_IDS = {
  facilities: {
    bahirDemoHealthCenter: '10000000-0000-4000-8000-000000000001',
    demoReferralHospital: '10000000-0000-4000-8000-000000000002',
  },
  departments: {
    demoLaboratory: '20000000-0000-4000-8000-000000000001',
  },
  patients: {
    demoPatientA: '30000000-0000-4000-8000-000000000001',
  },
  users: {
    nurseHana: '40000000-0000-4000-8000-000000000001',
    receptionDawit: '40000000-0000-4000-8000-000000000002',
    labSelam: '40000000-0000-4000-8000-000000000003',
    managerMeron: '40000000-0000-4000-8000-000000000004',
    demoPatientA: '40000000-0000-4000-8000-000000000005',
  },
} as const;

export const DEMO_CONFIRMATION_FLAG = '--confirm-demo-reset' as const;
export const DEMO_RESERVED_PUBLIC_REFERRAL_ID = 'RB-2026-0007' as const;
const DEMO_BCRYPT_ROUNDS = 10;

export const DEMO_FACILITIES = [
  {
    id: DEMO_SEED_IDS.facilities.bahirDemoHealthCenter,
    name: 'Bahir Demo Health Center',
    facilityType: 'Health Center',
    phone: '+251-58-000-0101',
    address: 'Bahir Dar Demo District',
    active: true,
  },
  {
    id: DEMO_SEED_IDS.facilities.demoReferralHospital,
    name: 'Demo Referral Hospital',
    facilityType: 'Referral Hospital',
    phone: '+251-58-000-0202',
    address: 'Bahir Dar Referral Campus',
    active: true,
  },
] as const;

export const DEMO_DEPARTMENTS = [
  {
    id: DEMO_SEED_IDS.departments.demoLaboratory,
    facilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
    name: 'Demo Laboratory',
    serviceType: 'Laboratory',
    active: true,
  },
] as const;

export const DEMO_PATIENTS = [
  {
    id: DEMO_SEED_IDS.patients.demoPatientA,
    healthIdReference: 'MOCK-FAYDA-100245',
    displayName: 'Demo Patient A',
    phoneMasked: '+251-9**-***-245',
    identitySource: 'MOCK_HEALTH_ID',
    verificationStatus: 'DEMO_VERIFIED',
  },
] as const;

export const DEMO_USERS: ReadonlyArray<{
  id: string;
  email: string;
  facilityId: string | null;
  departmentId: string | null;
  fullName: string;
  role: Role;
  active: boolean;
}> = [
  {
    id: DEMO_SEED_IDS.users.nurseHana,
    email: 'hana.sender@demo.referralbridge.local',
    facilityId: DEMO_SEED_IDS.facilities.bahirDemoHealthCenter,
    departmentId: null,
    fullName: 'Nurse Hana',
    role: 'SENDER_CLINICIAN',
    active: true,
  },
  {
    id: DEMO_SEED_IDS.users.receptionDawit,
    email: 'dawit.desk@demo.referralbridge.local',
    facilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
    departmentId: null,
    fullName: 'Reception Dawit',
    role: 'RECEIVING_DESK',
    active: true,
  },
  {
    id: DEMO_SEED_IDS.users.labSelam,
    email: 'selam.lab@demo.referralbridge.local',
    facilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
    departmentId: DEMO_SEED_IDS.departments.demoLaboratory,
    fullName: 'Lab Selam',
    role: 'DEPARTMENT_WORKER',
    active: true,
  },
  {
    id: DEMO_SEED_IDS.users.managerMeron,
    email: 'meron.manager@demo.referralbridge.local',
    facilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
    departmentId: null,
    fullName: 'Manager Meron',
    role: 'MANAGER',
    active: true,
  },
  {
    id: DEMO_SEED_IDS.users.demoPatientA,
    email: 'patient.a@demo.referralbridge.local',
    facilityId: null,
    departmentId: null,
    fullName: 'Demo Patient A',
    role: 'PATIENT',
    active: true,
  },
];

export type SeedDbClient = PrismaClient | Prisma.TransactionClient;

export interface SeedSummary {
  facilities: number;
  departments: number;
  patients: number;
  users: number;
}

export interface SeedDemoOptions {
  demoPassword?: string;
  nodeEnv?: string;
  appEnv?: string;
  vercelEnv?: string;
  allowInProduction?: boolean;
}

export class DemoSeedSafetyError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DemoSeedSafetyError';
    this.code = code;
  }
}

export function assertDemoSeedSafe(options: SeedDemoOptions = {}): string {
  const envs = [
    options.nodeEnv ?? process.env.NODE_ENV,
    options.appEnv ?? process.env.APP_ENV,
    options.vercelEnv ?? process.env.VERCEL_ENV,
  ]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.trim().toLowerCase());

  const allowInProduction =
    options.allowInProduction ??
    process.env.ALLOW_DEMO_SEED_IN_PRODUCTION === 'true';

  if (envs.includes('production') && !allowInProduction) {
    throw new DemoSeedSafetyError(
      'SEED_REFUSED_IN_PRODUCTION',
      'Demo seeding is prevented in production unless ALLOW_DEMO_SEED_IN_PRODUCTION=true is explicitly set.',
    );
  }

  const password = (
    options.demoPassword ??
    process.env.DEMO_USER_PASSWORD ??
    ''
  ).trim();

  if (password.length < 8) {
    throw new DemoSeedSafetyError(
      'DEMO_PASSWORD_REQUIRED',
      'DEMO_USER_PASSWORD must be set (at least 8 characters) to seed demo accounts.',
    );
  }

  return password;
}

/**
 * Idempotently seeds all deterministic demo facilities, departments,
 * mock patient references, and users using Prisma upserts.
 *
 * Password hashes are created from DEMO_USER_PASSWORD via bcryptjs ONLY when
 * creating a user record; existing demo users keep their current passwordHash
 * so re-seeding never silently overwrites passwords.
 *
 * Intentionally does NOT seed referral `RB-2026-0007`.
 */
export async function seedDemoData(
  db: SeedDbClient,
  options: SeedDemoOptions = {},
): Promise<SeedSummary> {
  const demoPassword = assertDemoSeedSafe(options);
  const initialPasswordHash = await bcrypt.hash(
    demoPassword,
    DEMO_BCRYPT_ROUNDS,
  );

  for (const facility of DEMO_FACILITIES) {
    await db.facility.upsert({
      where: { id: facility.id },
      update: {
        name: facility.name,
        facilityType: facility.facilityType,
        phone: facility.phone,
        address: facility.address,
        active: facility.active,
      },
      create: { ...facility },
    });
  }

  for (const department of DEMO_DEPARTMENTS) {
    await db.department.upsert({
      where: { id: department.id },
      update: {
        facilityId: department.facilityId,
        name: department.name,
        serviceType: department.serviceType,
        active: department.active,
      },
      create: { ...department },
    });
  }

  for (const patient of DEMO_PATIENTS) {
    await db.patientReference.upsert({
      where: { id: patient.id },
      update: {
        healthIdReference: patient.healthIdReference,
        displayName: patient.displayName,
        phoneMasked: patient.phoneMasked,
        identitySource: patient.identitySource,
        verificationStatus: patient.verificationStatus,
      },
      create: { ...patient },
    });
  }

  for (const user of DEMO_USERS) {
    const normalizedEmail = normalizeEmail(user.email);
    await db.user.upsert({
      where: { id: user.id },
      update: {
        email: normalizedEmail,
        facilityId: user.facilityId,
        departmentId: user.departmentId,
        fullName: user.fullName,
        role: user.role,
        active: user.active,
      },
      create: {
        id: user.id,
        email: normalizedEmail,
        passwordHash: initialPasswordHash,
        facilityId: user.facilityId,
        departmentId: user.departmentId,
        fullName: user.fullName,
        role: user.role,
        active: user.active,
      },
    });
  }

  return {
    facilities: DEMO_FACILITIES.length,
    departments: DEMO_DEPARTMENTS.length,
    patients: DEMO_PATIENTS.length,
    users: DEMO_USERS.length,
  };
}

export interface ResetSafetyOptions {
  nodeEnv?: string;
  appEnv?: string;
  vercelEnv?: string;
  args?: readonly string[];
  confirmFlagPresent?: boolean;
  databaseConfigured?: boolean;
  demoPassword?: string;
}

export class DemoResetSafetyError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DemoResetSafetyError';
    this.code = code;
  }
}

/**
 * Enforces strict production and explicit confirmation guards before any demo
 * reset operation can run.
 */
export function assertDemoResetSafe(options: ResetSafetyOptions): void {
  const envs = [options.nodeEnv, options.appEnv, options.vercelEnv]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.trim().toLowerCase());

  if (envs.includes('production')) {
    throw new DemoResetSafetyError(
      'RESET_REFUSED_IN_PRODUCTION',
      'Demo reset is strictly refused when running in a production environment.',
    );
  }

  const confirmed =
    options.confirmFlagPresent ??
    Boolean(options.args?.includes(DEMO_CONFIRMATION_FLAG));

  if (!confirmed) {
    throw new DemoResetSafetyError(
      'RESET_CONFIRMATION_REQUIRED',
      `Demo reset requires explicit confirmation flag '${DEMO_CONFIRMATION_FLAG}'.`,
    );
  }

  if (options.databaseConfigured === false) {
    throw new DemoResetSafetyError(
      'DATABASE_NOT_CONFIGURED',
      'Database is not configured. Set DATABASE_URL before running demo reset.',
    );
  }
}

export interface ResetSummary {
  deleted: {
    consentRecords: number;
    feedbacks: number;
    referralEvents: number;
    referrals: number;
    syncEvents: number;
    auditLogs: number;
    users: number;
    patientReferences: number;
    departments: number;
    facilities: number;
  };
  reseeded: SeedSummary;
}

/**
 * Safely deletes ONLY demo-scoped records (never truncating tables, never
 * calling unqualified deleteMany, and never modifying `_prisma_migrations`),
 * then idempotently recreates the deterministic demo seed entities.
 */
export async function resetDemoData(
  prisma: PrismaClient,
  safetyOptions: ResetSafetyOptions,
): Promise<ResetSummary> {
  assertDemoResetSafe(safetyOptions);

  const demoPassword = assertDemoSeedSafe({
    demoPassword: safetyOptions.demoPassword,
    nodeEnv: safetyOptions.nodeEnv,
    appEnv: safetyOptions.appEnv,
    vercelEnv: safetyOptions.vercelEnv,
  });

  const demoFacilityIds = Object.values(DEMO_SEED_IDS.facilities);
  const demoDepartmentIds = Object.values(DEMO_SEED_IDS.departments);
  const demoPatientIds = Object.values(DEMO_SEED_IDS.patients);
  const demoUserIds = Object.values(DEMO_SEED_IDS.users);
  const demoUserEmails = DEMO_USERS.map((u) => normalizeEmail(u.email));

  return prisma.$transaction(async (tx) => {
    const demoReferrals = await tx.referral.findMany({
      where: {
        OR: [
          { publicReferralId: DEMO_RESERVED_PUBLIC_REFERRAL_ID },
          { patientReferenceId: { in: demoPatientIds } },
          { senderFacilityId: { in: demoFacilityIds } },
          { receiverFacilityId: { in: demoFacilityIds } },
          { requestedDepartmentId: { in: demoDepartmentIds } },
          { createdBy: { in: demoUserIds } },
          { assignedTo: { in: demoUserIds } },
        ],
      },
      select: { id: true },
    });

    const demoReferralIds = demoReferrals.map((r) => r.id);

    const consentResult = await tx.consentRecord.deleteMany({
      where: {
        OR: [
          ...(demoReferralIds.length > 0
            ? [{ referralId: { in: demoReferralIds } }]
            : []),
          { patientReferenceId: { in: demoPatientIds } },
          { recordedBy: { in: demoUserIds } },
        ],
      },
    });

    const feedbackResult = await tx.feedback.deleteMany({
      where: {
        OR: [
          ...(demoReferralIds.length > 0
            ? [{ referralId: { in: demoReferralIds } }]
            : []),
          { createdBy: { in: demoUserIds } },
        ],
      },
    });

    const eventResult = await tx.referralEvent.deleteMany({
      where: {
        OR: [
          ...(demoReferralIds.length > 0
            ? [{ referralId: { in: demoReferralIds } }]
            : []),
          { createdBy: { in: demoUserIds } },
        ],
      },
    });

    const referralResult =
      demoReferralIds.length > 0
        ? await tx.referral.deleteMany({
            where: { id: { in: demoReferralIds } },
          })
        : { count: 0 };

    const syncEventResult = await tx.syncEvent.deleteMany({
      where: {
        userId: { in: demoUserIds },
      },
    });

    const auditLogResult = await tx.auditLog.deleteMany({
      where: {
        OR: [
          { actorUserId: { in: demoUserIds } },
          { facilityId: { in: demoFacilityIds } },
          ...(demoReferralIds.length > 0
            ? [{ entityId: { in: demoReferralIds } }]
            : []),
        ],
      },
    });

    const userResult = await tx.user.deleteMany({
      where: {
        OR: [{ id: { in: demoUserIds } }, { email: { in: demoUserEmails } }],
      },
    });

    const patientResult = await tx.patientReference.deleteMany({
      where: {
        OR: [
          { id: { in: demoPatientIds } },
          { healthIdReference: 'MOCK-FAYDA-100245' },
        ],
      },
    });

    const departmentResult = await tx.department.deleteMany({
      where: {
        id: { in: demoDepartmentIds },
      },
    });

    const facilityResult = await tx.facility.deleteMany({
      where: {
        id: { in: demoFacilityIds },
      },
    });

    const reseeded = await seedDemoData(tx, {
      demoPassword,
      nodeEnv: safetyOptions.nodeEnv,
      appEnv: safetyOptions.appEnv,
      vercelEnv: safetyOptions.vercelEnv,
    });

    return {
      deleted: {
        consentRecords: consentResult.count,
        feedbacks: feedbackResult.count,
        referralEvents: eventResult.count,
        referrals: referralResult.count,
        syncEvents: syncEventResult.count,
        auditLogs: auditLogResult.count,
        users: userResult.count,
        patientReferences: patientResult.count,
        departments: departmentResult.count,
        facilities: facilityResult.count,
      },
      reseeded,
    };
  });
}
