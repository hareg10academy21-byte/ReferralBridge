import { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateReferralData, ReferralDto } from '@referralbridge/shared';
import { createApp } from '../../app.js';
import * as envConfig from '../../config/env.js';
import { DEMO_SEED_IDS } from '../../db/demoSeed.js';
import {
  setAuthUserLookupForTests,
  type AuthenticatedUser,
} from '../../middleware/auth.js';
import { AUTH_COOKIE_NAME } from '../../utils/authCookies.js';
import { signAuthToken } from '../../utils/jwt.js';
import {
  ReferralService,
  referralService,
} from './referrals.service.js';
import type {
  ReferralAccessScope,
  ReferralRepository,
} from './referrals.repository.js';

const TEST_JWT_SECRET =
  '9f4c2a8b1d7e6035a9c8b4e2f1d07638a2b4c6d8e0f12345';

const OTHER_FACILITY_ID = '10000000-0000-4000-8000-000000000099';
const OTHER_DEPARTMENT_ID = '20000000-0000-4000-8000-000000000099';

function makeAuthUser(
  overrides: Partial<AuthenticatedUser> = {},
): AuthenticatedUser {
  return {
    id: DEMO_SEED_IDS.users.nurseHana,
    fullName: 'Nurse Hana',
    email: 'hana.sender@demo.referralbridge.local',
    role: 'SENDER_CLINICIAN',
    facilityId: DEMO_SEED_IDS.facilities.bahirDemoHealthCenter,
    departmentId: null,
    active: true,
    ...overrides,
  };
}

function makeCookieFor(user: AuthenticatedUser): string {
  setAuthUserLookupForTests(async (id) => (id === user.id ? user : null));
  const token = signAuthToken({ sub: user.id, role: user.role });
  return `${AUTH_COOKIE_NAME}=${token}`;
}

function makeSampleReferral(overrides: Partial<ReferralDto> = {}): ReferralDto {
  return {
    id: '60000000-0000-4000-8000-000000000001',
    publicReferralId: 'RB-20261210-A1B2',
    patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
    senderFacilityId: DEMO_SEED_IDS.facilities.bahirDemoHealthCenter,
    receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
    requestedDepartmentId: DEMO_SEED_IDS.departments.demoLaboratory,
    requestedService: 'Complete Blood Count',
    urgency: 'URGENT',
    shortReason: 'Persistent fever requiring laboratory workup',
    safetyWarning: null,
    consentStatus: 'RECORDED',
    status: 'DRAFT',
    appointmentStart: null,
    appointmentEnd: null,
    ticketNumber: null,
    clarificationReason: null,
    rejectionReason: null,
    createdBy: DEMO_SEED_IDS.users.nurseHana,
    assignedTo: null,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    version: 1,
    events: [
      {
        id: '70000000-0000-4000-8000-000000000001',
        clientEventId: '80000000-0000-4000-8000-000000000001',
        referralId: '60000000-0000-4000-8000-000000000001',
        eventType: 'REFERRAL_CREATED',
        fromStatus: null,
        toStatus: 'DRAFT',
        note: 'Referral RB-20261210-A1B2 created.',
        metadata: {},
        createdBy: DEMO_SEED_IDS.users.nurseHana,
        deviceId: null,
        clientCreatedAt: null,
        serverCreatedAt: '2026-12-10T00:00:00.000Z',
        eventVersion: 1,
      },
    ],
    ...overrides,
  };
}

describe('ReferralBridge API endpoints (RB-004 authenticated & authorized)', () => {
  const app = createApp();
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    setAuthUserLookupForTests(undefined);
  });

  afterEach(() => {
    setAuthUserLookupForTests(undefined);
    process.env.JWT_SECRET = originalJwtSecret;
  });

  it('GET /api/health returns ok and reports unconfigured database safely', async () => {
    vi.spyOn(envConfig, 'isDatabaseConfigured').mockReturnValue(false);
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('referralbridge-api');
    expect(res.body.database).toEqual({
      configured: false,
      connected: false,
      message: 'DATABASE_URL is not configured.',
    });
  });

  it('denies unauthenticated access to referral endpoints and ignores x-demo-role', async () => {
    const unauthList = await request(app).get('/api/referrals');
    expect(unauthList.status).toBe(401);
    expect(unauthList.body.error.code).toBe('UNAUTHENTICATED');

    const demoHeaderBypass = await request(app)
      .post('/api/referrals')
      .set('x-demo-role', 'SENDER_CLINICIAN')
      .send({});
    expect(demoHeaderBypass.status).toBe(401);
    expect(demoHeaderBypass.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('GET /api/referrals returns 503 DATABASE_NOT_CONFIGURED when authenticated and DB env is missing', async () => {
    vi.spyOn(envConfig, 'isDatabaseConfigured').mockReturnValue(false);
    const cookie = makeCookieFor(makeAuthUser());

    const res = await request(app)
      .get('/api/referrals')
      .set('Cookie', cookie);

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_NOT_CONFIGURED');
  });

  it('POST /api/referrals rejects non-SENDER_CLINICIAN roles even if x-demo-role is spoofed', async () => {
    for (const role of [
      'RECEIVING_DESK',
      'DEPARTMENT_WORKER',
      'MANAGER',
      'PATIENT',
      'ADMIN',
    ] as const) {
      const cookie = makeCookieFor(
        makeAuthUser({
          id: `40000000-0000-4000-8000-00000000010${role.length}`,
          role,
        }),
      );
      const res = await request(app)
        .post('/api/referrals')
        .set('Cookie', cookie)
        .set('x-demo-role', 'SENDER_CLINICIAN')
        .send({});

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
    }
  });

  it('POST /api/referrals rejects missing required fields and invalid urgency values', async () => {
    const cookie = makeCookieFor(makeAuthUser());

    const missingRes = await request(app)
      .post('/api/referrals')
      .set('Cookie', cookie)
      .send({ urgency: 'ROUTINE' });

    expect(missingRes.status).toBe(400);
    expect(missingRes.body.error.code).toBe('VALIDATION_ERROR');
    const fields = missingRes.body.error.details.map(
      (d: { field?: string }) => d.field,
    );
    expect(fields).toContain('patientReferenceId');
    expect(fields).toContain('receiverFacilityId');
    expect(fields).toContain('requestedService');
    expect(fields).toContain('shortReason');
    expect(fields).toContain('consentStatus');

    const badUrgency = await request(app)
      .post('/api/referrals')
      .set('Cookie', cookie)
      .send({
        patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
        receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
        requestedService: 'Complete Blood Count',
        urgency: 'EMERGENCY',
        shortReason: 'Persistent fever requiring laboratory workup',
        consentStatus: 'RECORDED',
      });

    expect(badUrgency.status).toBe(400);
    expect(badUrgency.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/referrals creates a referral using authenticated user context and rejects spoofed senderFacilityId', async () => {
    const clinician = makeAuthUser();
    const cookie = makeCookieFor(clinician);

    // Spoofed senderFacilityId must be rejected by server-side authorization
    const spoofedRes = await request(app)
      .post('/api/referrals')
      .set('Cookie', cookie)
      .send({
        patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
        senderFacilityId: OTHER_FACILITY_ID,
        receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
        requestedService: 'Complete Blood Count',
        urgency: 'URGENT',
        shortReason: 'Persistent fever requiring laboratory workup',
        consentStatus: 'RECORDED',
      });
    expect(spoofedRes.status).toBe(403);
    expect(spoofedRes.body.error.code).toBe('FACILITY_ACCESS_DENIED');

    const sample = makeSampleReferral();
    const createSpy = vi
      .spyOn(referralService, 'createReferral')
      .mockResolvedValueOnce(sample);

    const res = await request(app)
      .post('/api/referrals')
      .set('Cookie', cookie)
      .send({
        patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
        receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
        requestedDepartmentId: DEMO_SEED_IDS.departments.demoLaboratory,
        requestedService: 'Complete Blood Count',
        urgency: 'URGENT',
        shortReason: 'Persistent fever requiring laboratory workup',
        consentStatus: 'RECORDED',
      });

    expect(res.status).toBe(201);
    expect(res.body.referral.publicReferralId).toBe('RB-20261210-A1B2');
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        requestedService: 'Complete Blood Count',
      }),
      clinician,
    );
  });

  it('GET /api/referrals and GET /api/referrals/:id enforce facility, department, and role scoping', async () => {
    const sample = makeSampleReferral();

    // Authorized receiving desk in receiver facility
    const deskCookie = makeCookieFor(
      makeAuthUser({
        id: DEMO_SEED_IDS.users.receptionDawit,
        role: 'RECEIVING_DESK',
        facilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
      }),
    );
    vi.spyOn(referralService, 'listReferrals').mockResolvedValueOnce({
      referrals: [sample],
      summary: { total: 1, draft: 1, sent: 0, accepted: 0, completed: 0 },
    });

    const listRes = await request(app)
      .get('/api/referrals')
      .set('Cookie', deskCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.referrals).toHaveLength(1);

    // Cross-facility user denied
    const otherFacilityUser = makeAuthUser({
      id: '40000000-0000-4000-8000-000000000088',
      role: 'RECEIVING_DESK',
      facilityId: OTHER_FACILITY_ID,
    });
    const otherFacilityCookie = makeCookieFor(otherFacilityUser);
    const repoStub: ReferralRepository = {
      createWithInitialEvent: vi.fn(),
      findAllAndSummarize: vi.fn(),
      findByIdWithEvents: vi.fn(async () => sample),
    };
    const scopedService = new ReferralService(repoStub);
    await expect(
      scopedService.getReferralById(sample.id, otherFacilityUser),
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'FACILITY_ACCESS_DENIED',
    });

    // Cross-department worker denied
    const otherDeptWorker = makeAuthUser({
      id: '40000000-0000-4000-8000-000000000077',
      role: 'DEPARTMENT_WORKER',
      facilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
      departmentId: OTHER_DEPARTMENT_ID,
    });
    await expect(
      scopedService.getReferralById(sample.id, otherDeptWorker),
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'DEPARTMENT_ACCESS_DENIED',
    });

    // User without required facility assignment denied
    const unassignedManager = makeAuthUser({
      id: '40000000-0000-4000-8000-000000000066',
      role: 'MANAGER',
      facilityId: null,
    });
    const unassignedCookie = makeCookieFor(unassignedManager);
    const unassignedRes = await request(app)
      .get('/api/referrals')
      .set('Cookie', unassignedCookie);
    expect(unassignedRes.status).toBe(403);
    expect(unassignedRes.body.error.code).toBe('FACILITY_ASSIGNMENT_REQUIRED');

    // Department worker without departmentId denied
    const unassignedDeptWorker = makeAuthUser({
      id: '40000000-0000-4000-8000-000000000055',
      role: 'DEPARTMENT_WORKER',
      facilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
      departmentId: null,
    });
    const unassignedDeptCookie = makeCookieFor(unassignedDeptWorker);
    const unassignedDeptRes = await request(app)
      .get('/api/referrals')
      .set('Cookie', unassignedDeptCookie);
    expect(unassignedDeptRes.status).toBe(403);
    expect(unassignedDeptRes.body.error.code).toBe(
      'DEPARTMENT_ASSIGNMENT_REQUIRED',
    );

    // Patient denied facility list
    const patientCookie = makeCookieFor(
      makeAuthUser({
        id: DEMO_SEED_IDS.users.demoPatientA,
        role: 'PATIENT',
        facilityId: null,
      }),
    );
    const patientRes = await request(app)
      .get('/api/referrals')
      .set('Cookie', patientCookie);
    expect(patientRes.status).toBe(403);
    expect(patientRes.body.error.code).toBe('FORBIDDEN_ROLE');

    void otherFacilityCookie;
  });
});

describe('ReferralService transaction & code retry behavior', () => {
  it('retries publicReferralId generation on unique constraint collision and succeeds', async () => {
    let calls = 0;
    const fakeRepo: ReferralRepository = {
      async createWithInitialEvent(params: {
        data: CreateReferralData;
        senderFacilityId: string;
        publicReferralId: string;
        createdBy: string;
      }) {
        calls += 1;
        if (calls === 1) {
          throw new Prisma.PrismaClientKnownRequestError(
            'Unique constraint failed',
            { code: 'P2002', clientVersion: '6.19.3' },
          );
        }
        return makeSampleReferral({
          publicReferralId: params.publicReferralId,
          senderFacilityId: params.senderFacilityId,
          createdBy: params.createdBy,
          requestedService: params.data.requestedService,
        });
      },
      async findAllAndSummarize(
        _query: unknown,
        _scope: ReferralAccessScope,
      ) {
        return {
          referrals: [],
          summary: { total: 0, draft: 0, sent: 0, accepted: 0, completed: 0 },
        };
      },
      async findByIdWithEvents() {
        return null;
      },
    };

    const codes = ['RB-20261210-DUP1', 'RB-20261210-OK02'];
    const service = new ReferralService(
      fakeRepo,
      () => codes.shift() ?? 'RB-FALLBACK',
    );

    const authUser = makeAuthUser();
    const created = await service.createReferral(
      {
        patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
        receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
        requestedService: 'Laboratory Panel',
        urgency: 'ROUTINE',
        shortReason: 'Follow-up laboratory evaluation',
        consentStatus: 'RECORDED',
      },
      authUser,
    );

    expect(calls).toBe(2);
    expect(created.publicReferralId).toBe('RB-20261210-OK02');
    expect(created.senderFacilityId).toBe(authUser.facilityId);
    expect(created.createdBy).toBe(authUser.id);
  });
});
