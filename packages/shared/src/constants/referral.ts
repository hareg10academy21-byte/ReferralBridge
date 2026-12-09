/**
 * Authoritative domain constants for ReferralBridge (RB-003 specification).
 *
 * NOTE: DEMO_ROLE_HEADER is retained only for temporary prototype middleware
 * compatibility until RB-004 authentication is implemented.
 */

export const DEMO_ROLE_HEADER = 'x-demo-role' as const;

export const ROLES = [
  'SENDER_CLINICIAN',
  'SENDER_OFFICER',
  'RECEIVING_DESK',
  'DEPARTMENT_WORKER',
  'MANAGER',
  'PATIENT',
  'ADMIN',
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  SENDER_CLINICIAN: 'Sender Clinician',
  SENDER_OFFICER: 'Sender Officer',
  RECEIVING_DESK: 'Receiving Desk',
  DEPARTMENT_WORKER: 'Department Worker',
  MANAGER: 'Manager',
  PATIENT: 'Patient',
  ADMIN: 'Administrator',
};

export const REFERRAL_STATUSES = [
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
] as const;

export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

export const INITIAL_REFERRAL_STATUS: ReferralStatus = 'DRAFT';

export const REFERRAL_STATUS_LABELS: Record<ReferralStatus, string> = {
  DRAFT: 'Draft',
  SENT: 'Sent',
  RECEIVED: 'Received',
  NEEDS_CLARIFICATION: 'Needs Clarification',
  REJECTED: 'Rejected',
  ACCEPTED: 'Accepted',
  SCHEDULED: 'Scheduled',
  PATIENT_ARRIVED: 'Patient Arrived',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  FEEDBACK_SENT: 'Feedback Sent',
  CLOSED: 'Closed',
};

export const URGENCY_LEVELS = ['ROUTINE', 'URGENT'] as const;

export type Urgency = (typeof URGENCY_LEVELS)[number];
export type UrgencyLevel = Urgency;

export const URGENCY_LABELS: Record<Urgency, string> = {
  ROUTINE: 'Routine',
  URGENT: 'Urgent',
};

export const REFERRAL_EVENT_TYPES = [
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
] as const;

export type ReferralEventType = (typeof REFERRAL_EVENT_TYPES)[number];

export const REFERRAL_EVENT_TYPE_LABELS: Record<ReferralEventType, string> = {
  REFERRAL_CREATED: 'Referral Created',
  REFERRAL_RECEIVED: 'Referral Received',
  ACCEPTED: 'Accepted',
  NEEDS_CLARIFICATION: 'Needs Clarification',
  REJECTED: 'Rejected',
  SCHEDULED: 'Scheduled',
  PATIENT_ARRIVED: 'Patient Arrived',
  IN_PROGRESS: 'In Progress',
  SAMPLE_COLLECTED: 'Sample Collected',
  RESULT_READY: 'Result Ready',
  COMPLETED: 'Completed',
  FEEDBACK_SENT: 'Feedback Sent',
  CLOSED: 'Closed',
};

/**
 * Documented consent concepts from the specification.
 * Note: Additional consent constraint values were truncated in the PDF spec
 * and are intentionally NOT invented here pending clarification.
 */
export const CONSENT_STATUSES = ['RECORDED', 'EMERGENCY_PROCESS'] as const;

export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const CONSENT_STATUS_LABELS: Record<ConsentStatus, string> = {
  RECORDED: 'Recorded',
  EMERGENCY_PROCESS: 'Emergency Process',
};

export const AUDIT_RESULTS = ['SUCCESS', 'DENIED', 'FAILED'] as const;

export type AuditResult = (typeof AUDIT_RESULTS)[number];

export const MAX_SYNC_PAYLOAD_BYTES = 16_384;
