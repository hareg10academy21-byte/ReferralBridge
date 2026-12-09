import bcrypt from 'bcryptjs';
import { Prisma, type PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_CONFIRMATION_FLAG,
  DEMO_DEPARTMENTS,
  DEMO_FACILITIES,
  DEMO_PATIENTS,
  DEMO_RESERVED_PUBLIC_REFERRAL_ID,
  DEMO_SEED_IDS,
  DEMO_USERS,
  DemoResetSafetyError,
  DemoSeedSafetyError,
  assertDemoResetSafe,
  assertDemoSeedSafe,
  resetDemoData,
  seedDemoData,
} from './demoSeed.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TEST_DEMO_PASSWORD = 'DemoPasswordForTests123';

function createInMemorySeedClient() {
  const facilities = new Map<string, Record<string, unknown>>();
  const departments = new Map<string, Record<string, unknown>>();
  const patients = new Map<string, Record<string, unknown>>();
  const users = new Map<string, Record<string, unknown>>();
  const referrals = new Map<string, Record<string, unknown>>();

  const tx = {
    facility: {
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const record = facilities.has(where.id)
          ? { ...facilities.get(where.id), ...update }
          : { ...create };
        facilities.set(where.id, record);
        return record;
      }),
      deleteMany: vi.fn(async () => ({ count: facilities.size })),
    },
    department: {
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const record = departments.has(where.id)
          ? { ...departments.get(where.id), ...update }
          : { ...create };
        departments.set(where.id, record);
        return record;
      }),
      deleteMany: vi.fn(async () => ({ count: departments.size })),
    },
    patientReference: {
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const record = patients.has(where.id)
          ? { ...patients.get(where.id), ...update }
          : { ...create };
        patients.set(where.id, record);
        return record;
      }),
      deleteMany: vi.fn(async () => ({ count: patients.size })),
    },
    user: {
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const record = users.has(where.id)
          ? { ...users.get(where.id), ...update }
          : { ...create };
        users.set(where.id, record);
        return record;
      }),
      deleteMany: vi.fn(async () => ({ count: users.size })),
    },
    referral: {
      findMany: vi.fn(async () => Array.from(referrals.values())),
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    consentRecord: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    feedback: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    referralEvent: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    syncEvent: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    auditLog: { deleteMany: vi.fn(async () => ({ count: 0 })) },
  };

  return {
    tx,
    stores: { facilities, departments, patients, users, referrals },
  };
}

describe('RB-004 Prisma Schema Contract (DMMF)', () => {
  const models = Prisma.dmmf.datamodel.models;
  const modelByName = new Map(models.map((m) => [m.name, m]));

  it('contains exactly the 10 specification models without unrelated tables', () => {
    expect([...modelByName.keys()].sort()).toEqual([
      'AuditLog',
      'ConsentRecord',
      'Department',
      'Facility',
      'Feedback',
      'PatientReference',
      'Referral',
      'ReferralEvent',
      'SyncEvent',
      'User',
    ]);
  });

  it('updates User with unique email and non-null passwordHash while removing authUserId', () => {
    const user = modelByName.get('User')!;
    const fieldNames = user.fields.map((f) => f.name);

    expect(fieldNames).not.toContain('authUserId');

    const emailField = user.fields.find((f) => f.name === 'email');
    expect(emailField?.isUnique).toBe(true);
    expect(emailField?.isRequired).toBe(true);

    const passwordField = user.fields.find((f) => f.name === 'passwordHash');
    expect(passwordField?.isRequired).toBe(true);
    expect(passwordField?.type).toBe('String');
  });

  it('enforces unique constraints on publicReferralId, clientEventId, healthIdReference, and Department(facilityId, name)', () => {
    const referral = modelByName.get('Referral')!;
    expect(
      referral.fields.find((f) => f.name === 'publicReferralId')?.isUnique,
    ).toBe(true);

    const referralEvent = modelByName.get('ReferralEvent')!;
    expect(
      referralEvent.fields.find((f) => f.name === 'clientEventId')?.isUnique,
    ).toBe(true);

    const syncEvent = modelByName.get('SyncEvent')!;
    expect(
      syncEvent.fields.find((f) => f.name === 'clientEventId')?.isUnique,
    ).toBe(true);

    const patientRef = modelByName.get('PatientReference')!;
    expect(
      patientRef.fields.find((f) => f.name === 'healthIdReference')?.isUnique,
    ).toBe(true);

    const department = modelByName.get('Department')!;
    expect(department.uniqueFields).toContainEqual(['facilityId', 'name']);
  });
});

describe('RB-004 Demo Seed Idempotency, Hashing & Guards', () => {
  it('uses stable deterministic UUIDs and valid foreign key links', () => {
    const facilityIds = new Set(DEMO_FACILITIES.map((f) => f.id));
    const departmentIds = new Set(DEMO_DEPARTMENTS.map((d) => d.id));

    for (const group of Object.values(DEMO_SEED_IDS)) {
      for (const uuid of Object.values(group)) {
        expect(uuid).toMatch(UUID_REGEX);
      }
    }

    for (const dept of DEMO_DEPARTMENTS) {
      expect(facilityIds.has(dept.facilityId)).toBe(true);
    }

    for (const user of DEMO_USERS) {
      if (user.facilityId) {
        expect(facilityIds.has(user.facilityId)).toBe(true);
      }
      if (user.departmentId) {
        expect(departmentIds.has(user.departmentId)).toBe(true);
      }
    }
  });

  it('requires DEMO_USER_PASSWORD and refuses seeding in production by default', () => {
    expect(() =>
      assertDemoSeedSafe({ demoPassword: '', nodeEnv: 'development' }),
    ).toThrow(DemoSeedSafetyError);

    expect(() =>
      assertDemoSeedSafe({
        demoPassword: TEST_DEMO_PASSWORD,
        nodeEnv: 'production',
        allowInProduction: false,
      }),
    ).toThrow(/production/i);

    expect(
      assertDemoSeedSafe({
        demoPassword: TEST_DEMO_PASSWORD,
        nodeEnv: 'production',
        allowInProduction: true,
      }),
    ).toBe(TEST_DEMO_PASSWORD);
  });

  it('hashes demo passwords with bcrypt and does not overwrite existing password hashes on re-seed', async () => {
    const { tx, stores } = createInMemorySeedClient();

    const first = await seedDemoData(tx as unknown as PrismaClient, {
      demoPassword: TEST_DEMO_PASSWORD,
      nodeEnv: 'development',
    });

    expect(first).toEqual({
      facilities: 2,
      departments: 1,
      patients: 1,
      users: 5,
    });
    expect(stores.referrals.size).toBe(0);

    const hanaRecord = stores.users.get(DEMO_SEED_IDS.users.nurseHana)!;
    const originalHash = String(hanaRecord.passwordHash);
    expect(originalHash).not.toBe(TEST_DEMO_PASSWORD);
    expect(await bcrypt.compare(TEST_DEMO_PASSWORD, originalHash)).toBe(true);

    // Re-seed with a different password; existing user's passwordHash must remain preserved
    await seedDemoData(tx as unknown as PrismaClient, {
      demoPassword: 'DifferentSeedPassword999',
      nodeEnv: 'development',
    });

    const hanaAfterReseed = stores.users.get(DEMO_SEED_IDS.users.nurseHana)!;
    expect(hanaAfterReseed.passwordHash).toBe(originalHash);
    expect(stores.users.size).toBe(5);
  });
});

describe('RB-004 Safe Demo Reset Protections', () => {
  it('refuses to run in production even when confirmation flag is present', () => {
    expect(() =>
      assertDemoResetSafe({
        nodeEnv: 'production',
        args: [DEMO_CONFIRMATION_FLAG],
        databaseConfigured: true,
      }),
    ).toThrow(DemoResetSafetyError);
  });

  it('refuses to run without the explicit confirmation flag', () => {
    expect(() =>
      assertDemoResetSafe({
        nodeEnv: 'development',
        args: [],
        databaseConfigured: true,
      }),
    ).toThrow(/--confirm-demo-reset/);
  });

  it('scopes deletions strictly to demo records and recreates seed data', async () => {
    const { tx, stores } = createInMemorySeedClient();
    const mockPrisma = {
      $transaction: vi.fn(async (fn: (client: unknown) => Promise<unknown>) =>
        fn(tx),
      ),
    } as unknown as PrismaClient;

    const summary = await resetDemoData(mockPrisma, {
      nodeEnv: 'development',
      args: [DEMO_CONFIRMATION_FLAG],
      databaseConfigured: true,
      demoPassword: TEST_DEMO_PASSWORD,
    });

    expect(summary.reseeded).toEqual({
      facilities: 2,
      departments: 1,
      patients: 1,
      users: 5,
    });

    expect(tx.referral.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { publicReferralId: DEMO_RESERVED_PUBLIC_REFERRAL_ID },
          ]),
        }),
      }),
    );
    expect(tx.facility.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: Object.values(DEMO_SEED_IDS.facilities) } },
    });
    expect(stores.facilities.size).toBe(2);
    expect(stores.users.size).toBe(5);
  });
});
