import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REFERRAL_STATUSES,
  ROLES,
  type ReferralStatus,
  type Role,
} from '../constants/referral.js';
import {
  canTransition,
  getAllowedNextStatuses,
  getAllowedRolesForTransition,
  TRANSITIONS,
} from './transitions.js';

const DOCUMENTED_TRANSITIONS: ReadonlyArray<
  readonly [Role, ReferralStatus, ReferralStatus]
> = [
  ['SENDER_CLINICIAN', 'DRAFT', 'SENT'],
  ['RECEIVING_DESK', 'SENT', 'RECEIVED'],
  ['RECEIVING_DESK', 'SENT', 'NEEDS_CLARIFICATION'],
  ['RECEIVING_DESK', 'SENT', 'REJECTED'],
  ['RECEIVING_DESK', 'SENT', 'ACCEPTED'],
  ['RECEIVING_DESK', 'ACCEPTED', 'SCHEDULED'],
  ['DEPARTMENT_WORKER', 'SCHEDULED', 'PATIENT_ARRIVED'],
  ['DEPARTMENT_WORKER', 'PATIENT_ARRIVED', 'IN_PROGRESS'],
  ['DEPARTMENT_WORKER', 'IN_PROGRESS', 'COMPLETED'],
  ['RECEIVING_DESK', 'COMPLETED', 'FEEDBACK_SENT'],
  ['DEPARTMENT_WORKER', 'COMPLETED', 'FEEDBACK_SENT'],
  ['SENDER_CLINICIAN', 'FEEDBACK_SENT', 'CLOSED'],
  ['SENDER_OFFICER', 'FEEDBACK_SENT', 'CLOSED'],
];

test('canTransition permits every explicitly documented role transition', () => {
  for (const [role, from, to] of DOCUMENTED_TRANSITIONS) {
    assert.equal(
      canTransition(role, from, to),
      true,
      `Expected ${role} to be allowed: ${from} -> ${to}`,
    );
  }
});

test('canTransition rejects every undocumented role/from/to combination across the full matrix', () => {
  const allowedSet = new Set(
    DOCUMENTED_TRANSITIONS.map(([role, from, to]) => `${role}:${from}:${to}`),
  );

  for (const role of ROLES) {
    for (const from of REFERRAL_STATUSES) {
      for (const to of REFERRAL_STATUSES) {
        const key = `${role}:${from}:${to}`;
        const expected = allowedSet.has(key);
        assert.equal(
          canTransition(role, from, to),
          expected,
          `Unexpected transition result for ${key}`,
        );
      }
    }
  }
});

test('NEEDS_CLARIFICATION -> RECEIVED is rejected for all roles until spec ambiguity is resolved', () => {
  for (const role of ROLES) {
    assert.equal(
      canTransition(role, 'NEEDS_CLARIFICATION', 'RECEIVED'),
      false,
      `Expected NEEDS_CLARIFICATION -> RECEIVED to be rejected for ${role}`,
    );
  }
});

test('MANAGER, PATIENT, and ADMIN cannot perform any referral status transitions', () => {
  for (const role of ['MANAGER', 'PATIENT', 'ADMIN'] as const) {
    for (const from of REFERRAL_STATUSES) {
      assert.deepEqual(getAllowedNextStatuses(role, from), []);
    }
  }
});

test('TRANSITIONS table keys and helper functions stay consistent', () => {
  assert.deepEqual(
    getAllowedRolesForTransition('COMPLETED', 'FEEDBACK_SENT'),
    ['RECEIVING_DESK', 'DEPARTMENT_WORKER'],
  );
  assert.deepEqual(
    getAllowedRolesForTransition('FEEDBACK_SENT', 'CLOSED'),
    ['SENDER_CLINICIAN', 'SENDER_OFFICER'],
  );
  assert.deepEqual(getAllowedNextStatuses('RECEIVING_DESK', 'SENT'), [
    'RECEIVED',
    'NEEDS_CLARIFICATION',
    'REJECTED',
    'ACCEPTED',
  ]);
  assert.deepEqual(Object.keys(TRANSITIONS).sort(), [...REFERRAL_STATUSES].sort());
});
