import { Prisma } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateReferralData, ReferralDto } from '@referralbridge/shared';
import { DEMO_ROLE_HEADER } from '@referralbridge/shared';
import { createApp } from '../../app.js';
import * as envConfig from '../../config/env.js';
import { DEMO_SEED_IDS } from '../../db/demoSeed.js';
import {
  ReferralService,
  referralService,
} from './referrals.service.js';
import type { ReferralRepository } from './referrals.repository.js';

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

describe('ReferralBridge API endpoints', () => {
  const app = createApp();

  beforeEach(() => {
    vi.restoreAllMocks();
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

  it('GET /api/referrals returns 503 DATABASE_NOT_CONFIGURED when DB env is missing', async () => {
    vi.spyOn(envConfig, 'isDatabaseConfigured').mockReturnValue(false);
    const res = await request(app).get('/api/referrals');

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_NOT_CONFIGURED');
  });

  it('POST /api/referrals rejects requests missing x-demo-role header', async () => {
    const res = await request(app).post('/api/referrals').send({
      patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_ROLE_REQUIRED');
  });

  it('POST /api/referrals rejects disallowed demo roles', async () => {
    const res = await request(app)
      .post('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'RECEIVING_DESK')
      .send({});

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_ROLE_FORBIDDEN');
  });

  it('rejects invalid x-demo-role header values', async () => {
    const res = await request(app)
      .get('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'HEALTH_WORKER');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEMO_ROLE');
  });

  it('POST /api/referrals rejects missing required fields', async () => {
    const res = await request(app)
      .post('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'SENDER_CLINICIAN')
      .send({
        urgency: 'ROUTINE',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map(
      (d: { field?: string }) => d.field,
    );
    expect(fields).toContain('patientReferenceId');
    expect(fields).toContain('senderFacilityId');
    expect(fields).toContain('receiverFacilityId');
    expect(fields).toContain('requestedService');
    expect(fields).toContain('shortReason');
    expect(fields).toContain('consentStatus');
  });

  it('POST /api/referrals rejects invalid urgency values', async () => {
    const res = await request(app)
      .post('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'SENDER_CLINICIAN')
      .send({
        patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
        senderFacilityId: DEMO_SEED_IDS.facilities.bahirDemoHealthCenter,
        receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
        requestedService: 'Complete Blood Count',
        urgency: 'EMERGENCY',
        shortReason: 'Persistent fever requiring laboratory workup',
        consentStatus: 'RECORDED',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(
      res.body.error.details.some(
        (d: { field?: string }) => d.field === 'urgency',
      ),
    ).toBe(true);
  });

  it('POST /api/referrals creates a referral and initial event via service', async () => {
    const sample = makeSampleReferral();
    const createSpy = vi
      .spyOn(referralService, 'createReferral')
      .mockResolvedValueOnce(sample);

    const res = await request(app)
      .post('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'SENDER_CLINICIAN')
      .send({
        patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
        senderFacilityId: DEMO_SEED_IDS.facilities.bahirDemoHealthCenter,
        receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
        requestedDepartmentId: DEMO_SEED_IDS.departments.demoLaboratory,
        requestedService: 'Complete Blood Count',
        urgency: 'URGENT',
        shortReason: 'Persistent fever requiring laboratory workup',
        consentStatus: 'RECORDED',
      });

    expect(res.status).toBe(201);
    expect(res.body.referral.publicReferralId).toBe('RB-20261210-A1B2');
    expect(res.body.referral.status).toBe('DRAFT');
    expect(res.body.referral.events).toHaveLength(1);
    expect(res.body.referral.events[0].eventType).toBe('REFERRAL_CREATED');
    expect(createSpy).toHaveBeenCalledTimes(1);
  });

  it('GET /api/referrals and GET /api/referrals/:id return saved referrals', async () => {
    const sample = makeSampleReferral();
    vi.spyOn(referralService, 'listReferrals').mockResolvedValueOnce({
      referrals: [sample],
      summary: { total: 1, draft: 1, sent: 0, accepted: 0, completed: 0 },
    });
    vi.spyOn(referralService, 'getReferralById').mockResolvedValueOnce({
      referral: sample,
    });

    const listRes = await request(app).get('/api/referrals');
    expect(listRes.status).toBe(200);
    expect(listRes.body.referrals).toHaveLength(1);
    expect(listRes.body.summary).toEqual({
      total: 1,
      draft: 1,
      sent: 0,
      accepted: 0,
      completed: 0,
    });

    const detailRes = await request(app).get(`/api/referrals/${sample.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.referral.id).toBe(sample.id);
    expect(detailRes.body.referral.events[0].toStatus).toBe('DRAFT');
  });
});

describe('ReferralService transaction & code retry behavior', () => {
  it('retries publicReferralId generation on unique constraint collision and succeeds', async () => {
    let calls = 0;
    const fakeRepo: ReferralRepository = {
      async createWithInitialEvent(params: {
        data: CreateReferralData;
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
          requestedService: params.data.requestedService,
        });
      },
      async findAllAndSummarize() {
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

    const created = await service.createReferral(
      {
        patientReferenceId: DEMO_SEED_IDS.patients.demoPatientA,
        senderFacilityId: DEMO_SEED_IDS.facilities.bahirDemoHealthCenter,
        receiverFacilityId: DEMO_SEED_IDS.facilities.demoReferralHospital,
        requestedService: 'Laboratory Panel',
        urgency: 'ROUTINE',
        shortReason: 'Follow-up laboratory evaluation',
        consentStatus: 'RECORDED',
      },
      DEMO_SEED_IDS.users.nurseHana,
    );

    expect(calls).toBe(2);
    expect(created.publicReferralId).toBe('RB-20261210-OK02');
  });
});
