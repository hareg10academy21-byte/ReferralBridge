import type { ReferralStatus, Role } from './referral.js';

/**
 * Authoritative referral status transition policy from the ReferralBridge specification.
 *
 * Unresolved specification note:
 * The specification diagram includes `NEEDS_CLARIFICATION -> RECEIVED`, but the
 * allowed-transition list does not specify which role(s) are authorized to perform it.
 * That transition is intentionally omitted here until clarified.
 */
export const TRANSITIONS: Readonly<
  Record<ReferralStatus, Readonly<Partial<Record<ReferralStatus, readonly Role[]>>>>
> = {
  DRAFT: {
    SENT: ['SENDER_CLINICIAN'],
  },
  SENT: {
    RECEIVED: ['RECEIVING_DESK'],
    NEEDS_CLARIFICATION: ['RECEIVING_DESK'],
    REJECTED: ['RECEIVING_DESK'],
    ACCEPTED: ['RECEIVING_DESK'],
  },
  RECEIVED: {},
  NEEDS_CLARIFICATION: {},
  REJECTED: {},
  ACCEPTED: {
    SCHEDULED: ['RECEIVING_DESK'],
  },
  SCHEDULED: {
    PATIENT_ARRIVED: ['DEPARTMENT_WORKER'],
  },
  PATIENT_ARRIVED: {
    IN_PROGRESS: ['DEPARTMENT_WORKER'],
  },
  IN_PROGRESS: {
    COMPLETED: ['DEPARTMENT_WORKER'],
  },
  COMPLETED: {
    FEEDBACK_SENT: ['RECEIVING_DESK', 'DEPARTMENT_WORKER'],
  },
  FEEDBACK_SENT: {
    CLOSED: ['SENDER_CLINICIAN', 'SENDER_OFFICER'],
  },
  CLOSED: {},
} as const;

/**
 * Returns true if `role` is permitted to transition a referral from `from` to `to`.
 * Both frontend UI gating and backend authorization MUST use this single source of truth,
 * with the backend remaining authoritative.
 */
export function canTransition(
  role: Role,
  from: ReferralStatus,
  to: ReferralStatus,
): boolean {
  const allowedTargets = TRANSITIONS[from];
  if (!allowedTargets) {
    return false;
  }

  const allowedRoles = allowedTargets[to];
  if (!allowedRoles) {
    return false;
  }

  return allowedRoles.includes(role);
}

/**
 * Lists all destination statuses a given `role` can transition to from `from`.
 */
export function getAllowedNextStatuses(
  role: Role,
  from: ReferralStatus,
): ReferralStatus[] {
  const allowedTargets = TRANSITIONS[from];
  if (!allowedTargets) {
    return [];
  }

  return (Object.keys(allowedTargets) as ReferralStatus[]).filter((target) => {
    const allowedRoles = allowedTargets[target];
    return Boolean(allowedRoles && allowedRoles.includes(role));
  });
}

/**
 * Returns the roles permitted to execute a specific `from -> to` transition.
 */
export function getAllowedRolesForTransition(
  from: ReferralStatus,
  to: ReferralStatus,
): readonly Role[] {
  return TRANSITIONS[from]?.[to] ?? [];
}
