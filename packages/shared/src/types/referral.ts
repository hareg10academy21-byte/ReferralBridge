import type {
  DemoRole,
  GenderOption,
  ReferralStatus,
  UrgencyLevel,
} from '../constants/referral.js';

export interface ReferralEventDto {
  id: string;
  referralId: string;
  eventType: string;
  description: string;
  actorRole: DemoRole;
  createdAt: string;
}

export interface ReferralDto {
  id: string;
  referralCode: string;
  patientName: string;
  patientAge: number | null;
  gender: GenderOption | null;
  referralReason: string;
  requestedService: string;
  urgency: UrgencyLevel;
  sendingFacility: string;
  receivingFacility: string;
  clinicalNotes: string | null;
  status: ReferralStatus;
  createdAt: string;
  updatedAt: string;
  events?: ReferralEventDto[];
}

export interface ReferralSummaryDto {
  total: number;
  submitted: number;
  accepted: number;
  completed: number;
}

export interface ReferralListResponseDto {
  referrals: ReferralDto[];
  summary: ReferralSummaryDto;
}

export interface ReferralDetailResponseDto {
  referral: ReferralDto;
}

export interface HealthResponseDto {
  status: 'ok';
  service: string;
  timestamp: string;
  database: {
    configured: boolean;
    connected: boolean;
    message?: string;
  };
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}
