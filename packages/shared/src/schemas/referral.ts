import { z } from 'zod';
import {
  DEMO_ROLES,
  GENDER_OPTIONS,
  REFERRAL_STATUSES,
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

export const createReferralSchema = z.object({
  patientName: z
    .string({ required_error: 'Patient name is required' })
    .trim()
    .min(2, 'Patient name must be at least 2 characters')
    .max(120, 'Patient name must be 120 characters or fewer'),
  patientAge: z
    .number({ invalid_type_error: 'Patient age must be a valid number' })
    .int('Patient age must be a whole number')
    .min(0, 'Patient age cannot be negative')
    .max(130, 'Patient age must be 130 or less')
    .optional()
    .nullable(),
  gender: z
    .enum(GENDER_OPTIONS, {
      errorMap: () => ({ message: 'Select a valid gender option' }),
    })
    .optional()
    .nullable(),
  referralReason: z
    .string({ required_error: 'Referral reason is required' })
    .trim()
    .min(5, 'Referral reason must be at least 5 characters')
    .max(1000, 'Referral reason must be 1000 characters or fewer'),
  requestedService: z
    .string({ required_error: 'Requested service is required' })
    .trim()
    .min(2, 'Requested service must be at least 2 characters')
    .max(160, 'Requested service must be 160 characters or fewer'),
  urgency: z.enum(URGENCY_LEVELS, {
    errorMap: (issue) => ({
      message:
        issue.code === 'invalid_type'
          ? 'Urgency level is required'
          : 'Urgency must be ROUTINE, URGENT, or EMERGENCY',
    }),
  }),
  sendingFacility: z
    .string({ required_error: 'Sending facility is required' })
    .trim()
    .min(2, 'Sending facility must be at least 2 characters')
    .max(160, 'Sending facility must be 160 characters or fewer'),
  receivingFacility: z
    .string({ required_error: 'Receiving facility is required' })
    .trim()
    .min(2, 'Receiving facility must be at least 2 characters')
    .max(160, 'Receiving facility must be 160 characters or fewer'),
  clinicalNotes: optionalTrimmedString(2000, 'Clinical notes'),
});

export type CreateReferralInput = z.input<typeof createReferralSchema>;
export type CreateReferralData = z.output<typeof createReferralSchema>;

export const listReferralsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(REFERRAL_STATUSES).optional(),
  urgency: z.enum(URGENCY_LEVELS).optional(),
});

export type ListReferralsQuery = z.infer<typeof listReferralsQuerySchema>;

export const referralIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Referral ID is required'),
});

export const demoRoleSchema = z.enum(DEMO_ROLES);
