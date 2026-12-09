/**
 * Shared domain constants for ReferralBridge.
 *
 * NOTE: DEMO_ROLES and DEMO_ROLE_HEADER support a hackathon-only demo role
 * switcher and are NOT a production authentication or authorization mechanism.
 */

export const DEMO_ROLE_HEADER = 'x-demo-role' as const;

export const DEMO_ROLES = [
  'HEALTH_WORKER',
  'HOSPITAL_DESK',
  'LAB_STAFF',
] as const;

export type DemoRole = (typeof DEMO_ROLES)[number];

export const DEMO_ROLE_LABELS: Record<DemoRole, string> = {
  HEALTH_WORKER: 'Health Worker (Sending Facility)',
  HOSPITAL_DESK: 'Hospital Desk (Receiving Facility)',
  LAB_STAFF: 'Laboratory / Department Staff',
};

export const REFERRAL_STATUSES = [
  'SUBMITTED',
  'ACCEPTED',
  'REJECTED',
  'CLARIFICATION_REQUESTED',
  'ARRIVED',
  'IN_PROGRESS',
  'FEEDBACK_SENT',
  'COMPLETED',
] as const;

export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

export const INITIAL_REFERRAL_STATUS: ReferralStatus = 'SUBMITTED';

export const REFERRAL_STATUS_LABELS: Record<ReferralStatus, string> = {
  SUBMITTED: 'Submitted',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  CLARIFICATION_REQUESTED: 'Clarification Requested',
  ARRIVED: 'Patient Arrived',
  IN_PROGRESS: 'In Progress',
  FEEDBACK_SENT: 'Feedback Sent',
  COMPLETED: 'Completed',
};

export const URGENCY_LEVELS = ['ROUTINE', 'URGENT', 'EMERGENCY'] as const;

export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const URGENCY_LABELS: Record<UrgencyLevel, string> = {
  ROUTINE: 'Routine',
  URGENT: 'Urgent',
  EMERGENCY: 'Emergency',
};

export const GENDER_OPTIONS = [
  'FEMALE',
  'MALE',
  'OTHER',
  'PREFER_NOT_TO_SAY',
] as const;

export type GenderOption = (typeof GENDER_OPTIONS)[number];

export const GENDER_LABELS: Record<GenderOption, string> = {
  FEMALE: 'Female',
  MALE: 'Male',
  OTHER: 'Other',
  PREFER_NOT_TO_SAY: 'Prefer not to say',
};

export const REFERRAL_EVENT_TYPES = ['REFERRAL_CREATED'] as const;

export type ReferralEventType = (typeof REFERRAL_EVENT_TYPES)[number];
