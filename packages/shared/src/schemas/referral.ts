import { z } from 'zod';
import {
  AUDIT_RESULTS,
  CONSENT_STATUSES,
  MAX_SYNC_PAYLOAD_BYTES,
  REFERRAL_EVENT_TYPES,
  REFERRAL_STATUSES,
  ROLES,
  URGENCY_LEVELS,
} from '../constants/referral.js';

const optionalTrimmedString = (maxLength: number, label: string) =>
  z
    .string()
    .trim()
    .max(maxLength, `${label} must be ${maxLength} characters or fewer`)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : undefined));

export const roleSchema = z.enum(ROLES);
export const referralStatusSchema = z.enum(REFERRAL_STATUSES);
export const urgencySchema = z.enum(URGENCY_LEVELS, {
  errorMap: (issue) => ({
    message:
      issue.code === 'invalid_type'
        ? 'Urgency level is required'
        : 'Urgency must be ROUTINE or URGENT',
  }),
});
export const referralEventTypeSchema = z.enum(REFERRAL_EVENT_TYPES);
export const consentStatusSchema = z.enum(CONSENT_STATUSES, {
  errorMap: () => ({
    message: 'Consent status must be RECORDED or EMERGENCY_PROCESS',
  }),
});
export const auditResultSchema = z.enum(AUDIT_RESULTS);

export const createReferralSchema = z.object({
  patientReferenceId: z
    .string({ required_error: 'Patient reference ID is required' })
    .uuid('Patient reference ID must be a valid UUID'),
  senderFacilityId: z
    .string({ required_error: 'Sending facility ID is required' })
    .uuid('Sending facility ID must be a valid UUID'),
  receiverFacilityId: z
    .string({ required_error: 'Receiving facility ID is required' })
    .uuid('Receiving facility ID must be a valid UUID'),
  requestedDepartmentId: z
    .string()
    .uuid('Requested department ID must be a valid UUID')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  requestedService: z
    .string({ required_error: 'Requested service is required' })
    .trim()
    .min(2, 'Requested service must be at least 2 characters')
    .max(160, 'Requested service must be 160 characters or fewer'),
  urgency: urgencySchema,
  shortReason: z
    .string({ required_error: 'Short referral reason is required' })
    .trim()
    .min(5, 'Short referral reason must be at least 5 characters')
    .max(500, 'Short referral reason must be 500 characters or fewer'),
  safetyWarning: optionalTrimmedString(300, 'Safety warning'),
  consentStatus: consentStatusSchema,
});

export type CreateReferralInput = z.input<typeof createReferralSchema>;
export type CreateReferralData = z.output<typeof createReferralSchema>;

export const transitionReferralStatusSchema = z.object({
  toStatus: referralStatusSchema,
  note: optionalTrimmedString(1000, 'Transition note'),
  clarificationReason: optionalTrimmedString(500, 'Clarification reason'),
  rejectionReason: optionalTrimmedString(500, 'Rejection reason'),
  appointmentStart: z.string().datetime().optional().nullable(),
  appointmentEnd: z.string().datetime().optional().nullable(),
  ticketNumber: optionalTrimmedString(64, 'Ticket number'),
  clientEventId: z
    .string({ required_error: 'Client event ID is required' })
    .trim()
    .min(1, 'Client event ID is required')
    .max(128, 'Client event ID must be 128 characters or fewer'),
  deviceId: optionalTrimmedString(128, 'Device ID'),
  clientCreatedAt: z.string().datetime().optional().nullable(),
  expectedVersion: z.number().int().positive().optional(),
});

export type TransitionReferralStatusInput = z.input<
  typeof transitionReferralStatusSchema
>;
export type TransitionReferralStatusData = z.output<
  typeof transitionReferralStatusSchema
>;

export const createFeedbackSchema = z.object({
  summary: z
    .string({ required_error: 'Feedback summary is required' })
    .trim()
    .min(5, 'Feedback summary must be at least 5 characters')
    .max(1000, 'Feedback summary must be 1000 characters or fewer'),
  followUpRequired: z.boolean().default(false),
  followUpInstruction: optionalTrimmedString(500, 'Follow-up instruction'),
});

export type CreateFeedbackInput = z.input<typeof createFeedbackSchema>;
export type CreateFeedbackData = z.output<typeof createFeedbackSchema>;

export const createConsentRecordSchema = z.object({
  referralId: z.string().uuid('Referral ID must be a valid UUID'),
  patientReferenceId: z
    .string()
    .uuid('Patient reference ID must be a valid UUID'),
  purpose: z
    .string({ required_error: 'Consent purpose is required' })
    .trim()
    .min(2, 'Consent purpose must be at least 2 characters')
    .max(120, 'Consent purpose must be 120 characters or fewer'),
  status: consentStatusSchema,
  note: optionalTrimmedString(500, 'Consent note'),
});

export type CreateConsentRecordInput = z.input<typeof createConsentRecordSchema>;
export type CreateConsentRecordData = z.output<typeof createConsentRecordSchema>;

export const syncEventPayloadSchema = z.object({
  clientEventId: z
    .string({ required_error: 'Client event ID is required' })
    .trim()
    .min(1, 'Client event ID is required')
    .max(128, 'Client event ID must be 128 characters or fewer'),
  deviceId: z
    .string({ required_error: 'Device ID is required' })
    .trim()
    .min(1, 'Device ID is required')
    .max(128, 'Device ID must be 128 characters or fewer'),
  eventType: z
    .string({ required_error: 'Event type is required' })
    .trim()
    .min(1, 'Event type is required')
    .max(64, 'Event type must be 64 characters or fewer'),
  payload: z
    .record(z.unknown())
    .refine(
      (obj) => Buffer.byteLength(JSON.stringify(obj), 'utf8') <= MAX_SYNC_PAYLOAD_BYTES,
      `Sync payload must not exceed ${MAX_SYNC_PAYLOAD_BYTES} bytes`,
    ),
  clientCreatedAt: z.string().datetime('clientCreatedAt must be an ISO timestamp'),
});

export type SyncEventPayloadInput = z.input<typeof syncEventPayloadSchema>;
export type SyncEventPayloadData = z.output<typeof syncEventPayloadSchema>;

export const listReferralsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: referralStatusSchema.optional(),
  urgency: urgencySchema.optional(),
});

export type ListReferralsQuery = z.infer<typeof listReferralsQuerySchema>;

export const referralIdParamSchema = z.object({
  id: z.string().uuid('Referral ID must be a valid UUID'),
});
