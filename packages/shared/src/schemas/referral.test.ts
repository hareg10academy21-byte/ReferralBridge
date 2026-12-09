import assert from 'node:assert/strict';
import test from 'node:test';
import { createReferralSchema } from './referral.js';

test('createReferralSchema accepts valid minimal referral payload', () => {
  const result = createReferralSchema.safeParse({
    patientName: '  Hana Tadesse  ',
    referralReason: 'Persistent chest pain requiring specialist review',
    requestedService: 'Cardiology Consultation',
    urgency: 'URGENT',
    sendingFacility: 'Bole Health Center',
    receivingFacility: 'St. Paul Hospital',
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.patientName, 'Hana Tadesse');
    assert.equal(result.data.urgency, 'URGENT');
    assert.equal(result.data.clinicalNotes, undefined);
  }
});

test('createReferralSchema rejects missing required fields', () => {
  const result = createReferralSchema.safeParse({
    patientName: '',
    urgency: 'ROUTINE',
  });

  assert.equal(result.success, false);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path[0]);
    assert.ok(fields.includes('patientName'));
    assert.ok(fields.includes('referralReason'));
    assert.ok(fields.includes('requestedService'));
    assert.ok(fields.includes('sendingFacility'));
    assert.ok(fields.includes('receivingFacility'));
  }
});

test('createReferralSchema rejects invalid urgency value', () => {
  const result = createReferralSchema.safeParse({
    patientName: 'Dawit Bekele',
    referralReason: 'Suspected fracture requiring orthopedic imaging',
    requestedService: 'Orthopedics',
    urgency: 'CRITICAL',
    sendingFacility: 'Yeka Health Center',
    receivingFacility: 'Alert Hospital',
  });

  assert.equal(result.success, false);
  if (!result.success) {
    const urgencyIssue = result.error.issues.find(
      (issue) => issue.path[0] === 'urgency',
    );
    assert.ok(urgencyIssue);
  }
});

test('createReferralSchema rejects invalid patientAge values', () => {
  const result = createReferralSchema.safeParse({
    patientName: 'Dawit Bekele',
    patientAge: -4,
    referralReason: 'Suspected fracture requiring orthopedic imaging',
    requestedService: 'Orthopedics',
    urgency: 'ROUTINE',
    sendingFacility: 'Yeka Health Center',
    receivingFacility: 'Alert Hospital',
  });

  assert.equal(result.success, false);
});
