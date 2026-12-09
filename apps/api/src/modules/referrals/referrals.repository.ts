import { randomUUID } from 'node:crypto';
import type {
  CreateReferralData,
  ListReferralsQuery,
  ReferralDto,
  ReferralEventDto,
  ReferralEventType,
  ReferralStatus,
  ReferralSummaryDto,
  Urgency,
} from '@referralbridge/shared';
import { INITIAL_REFERRAL_STATUS } from '@referralbridge/shared';
import type {
  Department,
  Facility,
  PatientReference,
  Prisma,
  Referral,
  ReferralEvent,
} from '@prisma/client';
import { getPrismaClient } from '../../config/prisma.js';

export interface ReferralAccessScope {
  facilityId: string;
  departmentId?: string;
}

type ReferralWithRelations = Referral & {
  patientReference?: PatientReference;
  senderFacility?: Facility;
  receiverFacility?: Facility;
  requestedDepartment?: Department | null;
  events?: ReferralEvent[];
};

function serializeEvent(event: ReferralEvent): ReferralEventDto {
  return {
    id: event.id,
    clientEventId: event.clientEventId,
    referralId: event.referralId,
    eventType: event.eventType as ReferralEventType,
    fromStatus: event.fromStatus as ReferralStatus | null,
    toStatus: event.toStatus as ReferralStatus,
    note: event.note,
    metadata:
      typeof event.metadata === 'object' &&
      event.metadata !== null &&
      !Array.isArray(event.metadata)
        ? (event.metadata as Record<string, unknown>)
        : {},
    createdBy: event.createdBy,
    deviceId: event.deviceId,
    clientCreatedAt: event.clientCreatedAt
      ? event.clientCreatedAt.toISOString()
      : null,
    serverCreatedAt: event.serverCreatedAt.toISOString(),
    eventVersion: event.eventVersion,
  };
}

function serializeReferral(record: ReferralWithRelations): ReferralDto {
  return {
    id: record.id,
    publicReferralId: record.publicReferralId,
    patientReferenceId: record.patientReferenceId,
    senderFacilityId: record.senderFacilityId,
    receiverFacilityId: record.receiverFacilityId,
    requestedDepartmentId: record.requestedDepartmentId,
    requestedService: record.requestedService,
    urgency: record.urgency as Urgency,
    shortReason: record.shortReason,
    safetyWarning: record.safetyWarning,
    consentStatus: record.consentStatus,
    status: record.status as ReferralStatus,
    appointmentStart: record.appointmentStart
      ? record.appointmentStart.toISOString()
      : null,
    appointmentEnd: record.appointmentEnd
      ? record.appointmentEnd.toISOString()
      : null,
    ticketNumber: record.ticketNumber,
    clarificationReason: record.clarificationReason,
    rejectionReason: record.rejectionReason,
    createdBy: record.createdBy,
    assignedTo: record.assignedTo,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    version: record.version,
    ...(record.patientReference
      ? {
          patientReference: {
            id: record.patientReference.id,
            healthIdReference: record.patientReference.healthIdReference,
            displayName: record.patientReference.displayName,
            phoneMasked: record.patientReference.phoneMasked,
            identitySource: record.patientReference.identitySource,
            verificationStatus: record.patientReference.verificationStatus,
            createdAt: record.patientReference.createdAt.toISOString(),
          },
        }
      : {}),
    ...(record.senderFacility
      ? {
          senderFacility: {
            id: record.senderFacility.id,
            name: record.senderFacility.name,
            facilityType: record.senderFacility.facilityType,
            phone: record.senderFacility.phone,
            address: record.senderFacility.address,
            active: record.senderFacility.active,
            createdAt: record.senderFacility.createdAt.toISOString(),
          },
        }
      : {}),
    ...(record.receiverFacility
      ? {
          receiverFacility: {
            id: record.receiverFacility.id,
            name: record.receiverFacility.name,
            facilityType: record.receiverFacility.facilityType,
            phone: record.receiverFacility.phone,
            address: record.receiverFacility.address,
            active: record.receiverFacility.active,
            createdAt: record.receiverFacility.createdAt.toISOString(),
          },
        }
      : {}),
    ...(record.requestedDepartment !== undefined
      ? {
          requestedDepartment: record.requestedDepartment
            ? {
                id: record.requestedDepartment.id,
                facilityId: record.requestedDepartment.facilityId,
                name: record.requestedDepartment.name,
                serviceType: record.requestedDepartment.serviceType,
                active: record.requestedDepartment.active,
                createdAt: record.requestedDepartment.createdAt.toISOString(),
              }
            : null,
        }
      : {}),
    ...(record.events ? { events: record.events.map(serializeEvent) } : {}),
  };
}

export interface ReferralRepository {
  createWithInitialEvent(params: {
    data: CreateReferralData;
    senderFacilityId: string;
    publicReferralId: string;
    createdBy: string;
  }): Promise<ReferralDto>;
  findAllAndSummarize(
    query: ListReferralsQuery,
    scope: ReferralAccessScope,
  ): Promise<{
    referrals: ReferralDto[];
    summary: ReferralSummaryDto;
  }>;
  findByIdWithEvents(id: string): Promise<ReferralDto | null>;
}

export class PrismaReferralRepository implements ReferralRepository {
  async createWithInitialEvent(params: {
    data: CreateReferralData;
    senderFacilityId: string;
    publicReferralId: string;
    createdBy: string;
  }): Promise<ReferralDto> {
    const prisma = getPrismaClient();
    const { data, senderFacilityId, publicReferralId, createdBy } = params;

    const created = await prisma.$transaction(async (tx) => {
      const referral = await tx.referral.create({
        data: {
          publicReferralId,
          patientReferenceId: data.patientReferenceId,
          senderFacilityId,
          receiverFacilityId: data.receiverFacilityId,
          requestedDepartmentId: data.requestedDepartmentId ?? null,
          requestedService: data.requestedService,
          urgency: data.urgency,
          shortReason: data.shortReason,
          safetyWarning: data.safetyWarning ?? null,
          consentStatus: data.consentStatus,
          status: INITIAL_REFERRAL_STATUS,
          createdBy,
        },
        include: {
          patientReference: true,
          senderFacility: true,
          receiverFacility: true,
          requestedDepartment: true,
        },
      });

      const event = await tx.referralEvent.create({
        data: {
          clientEventId: randomUUID(),
          referralId: referral.id,
          eventType: 'REFERRAL_CREATED',
          fromStatus: null,
          toStatus: INITIAL_REFERRAL_STATUS,
          note: `Referral ${publicReferralId} created.`,
          metadata: {},
          createdBy,
          eventVersion: 1,
        },
      });

      return {
        ...referral,
        events: [event],
      };
    });

    return serializeReferral(created);
  }

  async findAllAndSummarize(
    query: ListReferralsQuery,
    scope: ReferralAccessScope,
  ): Promise<{
    referrals: ReferralDto[];
    summary: ReferralSummaryDto;
  }> {
    const prisma = getPrismaClient();

    const scopeWhere: Prisma.ReferralWhereInput = scope.departmentId
      ? {
          receiverFacilityId: scope.facilityId,
          requestedDepartmentId: scope.departmentId,
        }
      : {
          OR: [
            { senderFacilityId: scope.facilityId },
            { receiverFacilityId: scope.facilityId },
          ],
        };

    const filterConditions: Prisma.ReferralWhereInput[] = [scopeWhere];

    if (query.status) {
      filterConditions.push({ status: query.status });
    }
    if (query.urgency) {
      filterConditions.push({ urgency: query.urgency });
    }
    if (query.search) {
      filterConditions.push({
        OR: [
          { publicReferralId: { contains: query.search, mode: 'insensitive' } },
          { requestedService: { contains: query.search, mode: 'insensitive' } },
          { shortReason: { contains: query.search, mode: 'insensitive' } },
          {
            patientReference: {
              displayName: { contains: query.search, mode: 'insensitive' },
            },
          },
          {
            senderFacility: {
              name: { contains: query.search, mode: 'insensitive' },
            },
          },
          {
            receiverFacility: {
              name: { contains: query.search, mode: 'insensitive' },
            },
          },
        ],
      });
    }

    const where: Prisma.ReferralWhereInput = { AND: filterConditions };

    const [records, statusGroups] = await Promise.all([
      prisma.referral.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          patientReference: true,
          senderFacility: true,
          receiverFacility: true,
          requestedDepartment: true,
        },
      }),
      prisma.referral.groupBy({
        by: ['status'],
        where: scopeWhere,
        _count: { _all: true },
      }),
    ]);

    const summary: ReferralSummaryDto = {
      total: 0,
      draft: 0,
      sent: 0,
      accepted: 0,
      completed: 0,
    };

    for (const group of statusGroups) {
      const count = group._count._all;
      summary.total += count;
      if (group.status === 'DRAFT') summary.draft = count;
      if (group.status === 'SENT') summary.sent = count;
      if (group.status === 'ACCEPTED') summary.accepted = count;
      if (group.status === 'COMPLETED') summary.completed = count;
    }

    return {
      referrals: records.map((record) => serializeReferral(record)),
      summary,
    };
  }

  async findByIdWithEvents(id: string): Promise<ReferralDto | null> {
    const prisma = getPrismaClient();
    const record = await prisma.referral.findUnique({
      where: { id },
      include: {
        patientReference: true,
        senderFacility: true,
        receiverFacility: true,
        requestedDepartment: true,
        events: {
          orderBy: { serverCreatedAt: 'asc' },
        },
      },
    });

    if (!record) {
      return null;
    }

    return serializeReferral(record);
  }
}
