import type {
  AuditResult,
  ReferralEventType,
  ReferralStatus,
  Role,
  Urgency,
} from '../constants/referral.js';

export interface FacilityDto {
  id: string;
  name: string;
  facilityType: string;
  phone: string | null;
  address: string | null;
  active: boolean;
  createdAt: string;
}

export interface DepartmentDto {
  id: string;
  facilityId: string;
  name: string;
  serviceType: string;
  active: boolean;
  createdAt: string;
}

export interface UserSummaryDto {
  id: string;
  authUserId: string;
  facilityId: string | null;
  departmentId: string | null;
  fullName: string;
  role: Role;
  active: boolean;
  createdAt: string;
}

export interface PatientReferenceDto {
  id: string;
  healthIdReference: string;
  displayName: string;
  phoneMasked: string | null;
  identitySource: string;
  verificationStatus: string;
  createdAt: string;
}

export interface ReferralEventDto {
  id: string;
  clientEventId: string;
  referralId: string;
  eventType: ReferralEventType;
  fromStatus: ReferralStatus | null;
  toStatus: ReferralStatus;
  note: string | null;
  metadata: Record<string, unknown>;
  createdBy: string;
  deviceId: string | null;
  clientCreatedAt: string | null;
  serverCreatedAt: string;
  eventVersion: number;
}

export interface FeedbackDto {
  id: string;
  referralId: string;
  summary: string;
  followUpRequired: boolean;
  followUpInstruction: string | null;
  createdBy: string;
  createdAt: string;
}

export interface ConsentRecordDto {
  id: string;
  referralId: string;
  patientReferenceId: string;
  purpose: string;
  status: string;
  recordedBy: string;
  recordedAt: string;
  note: string | null;
}

export interface SyncEventDto {
  id: string;
  clientEventId: string;
  userId: string;
  deviceId: string;
  eventType: string;
  payload: Record<string, unknown>;
  clientCreatedAt: string;
  receivedAt: string | null;
  syncStatus: string;
  conflictReason: string | null;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  actorUserId: string | null;
  facilityId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  result: AuditResult;
  ipAddress: string | null;
  deviceId: string | null;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface ReferralDto {
  id: string;
  publicReferralId: string;
  patientReferenceId: string;
  senderFacilityId: string;
  receiverFacilityId: string;
  requestedDepartmentId: string | null;
  requestedService: string;
  urgency: Urgency;
  shortReason: string;
  safetyWarning: string | null;
  consentStatus: string;
  status: ReferralStatus;
  appointmentStart: string | null;
  appointmentEnd: string | null;
  ticketNumber: string | null;
  clarificationReason: string | null;
  rejectionReason: string | null;
  createdBy: string;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  patientReference?: PatientReferenceDto;
  senderFacility?: FacilityDto;
  receiverFacility?: FacilityDto;
  requestedDepartment?: DepartmentDto | null;
  events?: ReferralEventDto[];
  feedback?: FeedbackDto | null;
  consentRecords?: ConsentRecordDto[];
}

export interface ReferralSummaryDto {
  total: number;
  draft: number;
  sent: number;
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
