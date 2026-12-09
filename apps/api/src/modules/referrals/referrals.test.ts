import { Prisma } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CreateReferralData,
  DemoRole,
  ListReferralsQuery,
  ReferralDto,
} from '@referralbridge/shared';
import { DEMO_ROLE_HEADER } from '@referralbridge/shared';
import { createApp } from '../../app.js';
import {
  ReferralService,
  referralService,
} from './referrals.service.js';
import type { ReferralRepository } from './referrals.repository.js';

function makeSampleReferral(overrides: Partial<ReferralDto> = {}): ReferralDto {
  return {
    id: 'clx1234567890abcdef',
    referralCode: 'RB-20261209-A1B2',
    patientName: 'Selamawit Tesfaye',
    patientAge: 34,
    gender: 'FEMALE',
    referralReason: 'Requires specialist cardiology evaluation for murmur',
    requestedService: 'Cardiology Consultation',
    urgency: 'URGENT',
    sendingFacility: 'Kirkos Health Center',
    receivingFacility: 'Tikur Anbessa Hospital',
    clinicalNotes: 'Synthetic demo referral note',
    status: 'SUBMITTED',
    createdAt: '2026-12-09T20:00:00.000Z',
    updatedAt: '2026-12-09T20:00:00.000Z',
    events: [
      {
        id: 'evt_1',
        referralId: 'clx1234567890abcdef',
        eventType: 'REFERRAL_CREATED',
        description:
          'Referral RB-20261209-A1B2 submitted from Kirkos Health Center to Tikur Anbessa Hospital.',
        actorRole: 'HEALTH_WORKER',
        createdAt: '2026-12-09T20:00:00.000Z',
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
    const res = await request(app).get('/api/referrals');

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_NOT_CONFIGURED');
  });

  it('POST /api/referrals rejects requests missing x-demo-role header', async () => {
    const res = await request(app).post('/api/referrals').send({
      patientName: 'Selamawit Tesfaye',
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_ROLE_REQUIRED');
  });

  it('POST /api/referrals rejects disallowed demo roles', async () => {
    const res = await request(app)
      .post('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'HOSPITAL_DESK')
      .send({});

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_ROLE_FORBIDDEN');
  });

  it('rejects invalid x-demo-role header values', async () => {
    const res = await request(app)
      .get('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'SUPER_ADMIN');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEMO_ROLE');
  });

  it('POST /api/referrals rejects missing required fields', async () => {
    const res = await request(app)
      .post('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'HEALTH_WORKER')
      .send({
        patientName: '',
        urgency: 'ROUTINE',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map(
      (d: { field?: string }) => d.field,
    );
    expect(fields).toContain('patientName');
    expect(fields).toContain('referralReason');
    expect(fields).toContain('requestedService');
    expect(fields).toContain('sendingFacility');
    expect(fields).toContain('receivingFacility');
  });

  it('POST /api/referrals rejects invalid urgency values', async () => {
    const res = await request(app)
      .post('/api/referrals')
      .set(DEMO_ROLE_HEADER, 'HEALTH_WORKER')
      .send({
        patientName: 'Selamawit Tesfaye',
        referralReason: 'Specialist evaluation needed',
        requestedService: 'Cardiology',
        urgency: 'EXTREME',
        sendingFacility: 'Kirkos Health Center',
        receivingFacility: 'Tikur Anbessa Hospital',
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
      .set(DEMO_ROLE_HEADER, 'HEALTH_WORKER')
      .send({
        patientName: 'Selamawit Tesfaye',
        patientAge: 34,
        gender: 'FEMALE',
        referralReason: 'Requires specialist cardiology evaluation for murmur',
        requestedService: 'Cardiology Consultation',
        urgency: 'URGENT',
        sendingFacility: 'Kirkos Health Center',
        receivingFacility: 'Tikur Anbessa Hospital',
        clinicalNotes: 'Synthetic demo referral note',
      });

    expect(res.status).toBe(201);
    expect(res.body.referral.referralCode).toBe('RB-20261209-A1B2');
    expect(res.body.referral.status).toBe('SUBMITTED');
    expect(res.body.referral.events).toHaveLength(1);
    expect(res.body.referral.events[0].eventType).toBe('REFERRAL_CREATED');
    expect(createSpy).toHaveBeenCalledTimes(1);
  });

  it('GET /api/referrals and GET /api/referrals/:id return saved referrals', async () => {
    const sample = makeSampleReferral();
    vi.spyOn(referralService, 'listReferrals').mockResolvedValueOnce({
      referrals: [sample],
      summary: { total: 1, submitted: 1, accepted: 0, completed: 0 },
    });
    vi.spyOn(referralService, 'getReferralById').mockResolvedValueOnce({
      referral: sample,
    });

    const listRes = await request(app).get('/api/referrals');
    expect(listRes.status).toBe(200);
    expect(listRes.body.referrals).toHaveLength(1);
    expect(listRes.body.summary).toEqual({
      total: 1,
      submitted: 1,
      accepted: 0,
      completed: 0,
    });

    const detailRes = await request(app).get(`/api/referrals/${sample.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.referral.id).toBe(sample.id);
    expect(detailRes.body.referral.events[0].actorRole).toBe('HEALTH_WORKER');
  });
});

describe('ReferralService transaction & code retry behavior', () => {
  it('retries code generation on unique constraint collision and succeeds', async () => {
    let calls = 0;
    const fakeRepo: ReferralRepository = {
      async createWithInitialEvent(params: {
        data: CreateReferralData;
        referralCode: string;
        actorRole: DemoRole;
      }) {
        calls += 1;
        if (calls === 1) {
          throw new Prisma.PrismaClientKnownRequestError(
            'Unique constraint failed',
            { code: 'P2002', clientVersion: '6.6.0' },
          );
        }
        return makeSampleReferral({
          referralCode: params.referralCode,
          patientName: params.data.patientName,
        });
      },
      async findAllAndSummarize(_query: ListReferralsQuery) {
        return {
          referrals: [],
          summary: { total: 0, submitted: 0, accepted: 0, completed: 0 },
        };
      },
      async findByIdWithEvents() {
        return null;
      },
    };

    const codes = ['RB-20261209-DUP1', 'RB-20261209-OK02'];
    const service = new ReferralService(fakeRepo, () => codes.shift() ?? 'RB-FALLBACK');

    const created = await service.createReferral(
      {
        patientName: 'Abebe Kebede',
        referralReason: 'Follow-up neurology evaluation',
        requestedService: 'Neurology',
        urgency: 'ROUTINE',
        sendingFacility: 'Lideta Clinic',
        receivingFacility: 'Zewditu Memorial Hospital',
      },
      'HEALTH_WORKER',
    );

    expect(calls).toBe(2);
    expect(created.referralCode).toBe('RB-20261209-OK02');
  });
});
