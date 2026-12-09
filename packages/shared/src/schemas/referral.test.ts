import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONSENT_STATUSES,
  INITIAL_REFERRAL_STATUS,
  REFERRAL_EVENT_TYPES,
  REFERRAL_STATUSES,
  ROLES,
  URGENCY_LEVELS,
} from '../constants/referral.js';
import {
  createConsentRecordSchema,
  createFeedbackSchema,
  createReferralSchema,
  syncEventPayloadSchema,
  transitionReferralStatusSchema,
} from './referral.js';

test('domain constants match exact RB-003 specification values', () => {
  assert.deepEqual(ROLES, [
    'SENDER_CLINICIAN',
    'SENDER_OFFICER',
    'RECEIVING_DESK',
    'DEPARTMENT_WORKER',
    'MANAGER',
    'PATIENT',
    'ADMIN',
  ]);

  assert.deepEqual(REFERRAL_STATUSES, [
    'DRAFT',
    'SENT',
    'RECEIVED',
    'NEEDS_CLARIFICATION',
    'REJECTED',
    'ACCEPTED',
    'SCHEDULED',
    'PATIENT_ARRIVED',
    'IN_PROGRESS',
    'COMPLETED',
    'FEEDBACK_SENT',
    'CLOSED',
  ]);

  assert.equal(INITIAL_REFERRAL_STATUS, 'DRAFT');
  assert.deepEqual(URGENCY_LEVELS, ['ROUTINE', 'URGENT']);
  assert.deepEqual(CONSENT_STATUSES, ['RECORDED', 'EMERGENCY_PROCESS']);

  assert.deepEqual(REFERRAL_EVENT_TYPES, [
    'REFERRAL_CREATED',
    'REFERRAL_RECEIVED',
    'ACCEPTED',
    'NEEDS_CLARIFICATION',
    'REJECTED',
    'SCHEDULED',
    'PATIENT_ARRIVED',
    'IN_PROGRESS',
    'SAMPLE_COLLECTED',
    'RESULT_READY',
    'COMPLETED',
    'FEEDBACK_SENT',
    'CLOSED',
  ]);

  // Verify SAMPLE_COLLECTED and RESULT_READY are event types, not referral statuses
  assert.ok(REFERRAL_EVENT_TYPES.includes('SAMPLE_COLLECTED'));
  assert.ok(REFERRAL_EVENT_TYPES.includes('RESULT_READY'));
  assert.equal(
    (REFERRAL_STATUSES as readonly string[]).includes('SAMPLE_COLLECTED'),
    false,
  );
  assert.equal(
    (REFERRAL_STATUSES as readonly string[]).includes('RESULT_READY'),
    false,
  );

  // Verify removed RB-002 erroneous values are absent
  for (const forbiddenRole of ['HEALTH_WORKER', 'HOSPITAL_DESK', 'LAB_STAFF']) {
    assert.equal((ROLES as readonly string[]).includes(forbiddenRole), false);
  }
  for (const forbiddenStatus of [
    'SUBMITTED',
    'ARRIVED',
    'CLARIFICATION_REQUESTED',
  ]) {
    assert.equal(
      (REFERRAL_STATUSES as readonly string[]).includes(forbiddenStatus),
      false,
    );
  }
  assert.equal((URGENCY_LEVELS as readonly string[]).includes('EMERGENCY'), false);
});

test('createReferralSchema accepts valid specification-aligned referral payload', () => {
  const result = createReferralSchema.safeParse({
    patientReferenceId: '30000000-0000-4000-8000-000000000001',
    senderFacilityId: '10000000-0000-4000-8000-000000000001',
    receiverFacilityId: '10000000-0000-4000-8000-000000000002',
    requestedDepartmentId: '20000000-0000-4000-8000-000000000001',
    requestedService: '  Complete Blood Count  ',
    urgency: 'URGENT',
    shortReason: '  Persistent fever requiring laboratory workup  ',
    safetyWarning: '   ',
    consentStatus: 'RECORDED',
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.requestedService, 'Complete Blood Count');
    assert.equal(
      result.data.shortReason,
      'Persistent fever requiring laboratory workup',
    );
    assert.equal(result.data.safetyWarning, undefined);
    assert.equal(result.data.urgency, 'URGENT');
    assert.equal(result.data.consentStatus, 'RECORDED');
  }
});

test('createReferralSchema rejects invalid UUIDs, missing fields, and EMERGENCY urgency', () => {
  const result = createReferralSchema.safeParse({
    patientReferenceId: 'not-a-uuid',
    senderFacilityId: 'invalid',
    receiverFacilityId: '10000000-0000-4000-8000-000000000002',
    requestedService: '',
    urgency: 'EMERGENCY',
    shortReason: 'abc',
    consentStatus: 'UNKNOWN',
  });

  assert.equal(result.success, false);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path[0]);
    assert.ok(fields.includes('patientReferenceId'));
    assert.ok(fields.includes('senderFacilityId'));
    assert.ok(fields.includes('requestedService'));
    assert.ok(fields.includes('urgency'));
    assert.ok(fields.includes('shortReason'));
    assert.ok(fields.includes('consentStatus'));
  }
});

test('transitionReferralStatusSchema, createFeedbackSchema, and createConsentRecordSchema validate payloads', () => {
  const transitionOk = transitionReferralStatusSchema.safeParse({
    toStatus: 'SENT',
    clientEventId: 'evt-uuid-123',
    note: 'Sent to Demo Referral Hospital',
  });
  assert.equal(transitionOk.success, true);

  const feedbackOk = createFeedbackSchema.safeParse({
    summary: 'CBC results completed and reviewed.',
    followUpRequired: true,
    followUpInstruction: 'Repeat CBC in 7 days.',
  });
  assert.equal(feedbackOk.success, true);

  const consentOk = createConsentRecordSchema.safeParse({
    referralId: '60000000-0000-4000-8000-000000000001',
    patientReferenceId: '30000000-0000-4000-8000-000000000001',
    purpose: 'REFERRAL_COORDINATION',
    status: 'EMERGENCY_PROCESS',
  });
  assert.equal(consentOk.success, true);
});

test('syncEventPayloadSchema enforces bounded payload size', () => {
  const oversized = 'x'.repeat(20_000);
  const res = syncEventPayloadSchema.safeParse({
    clientEventId: 'sync-evt-1',
    deviceId: 'device-1',
    eventType: 'REFERRAL_CREATED',
    payload: { blob: oversized },
    clientCreatedAt: '2026-12-10T00:00:00.000Z',
  });
  assert.equal(res.success, false);
});
