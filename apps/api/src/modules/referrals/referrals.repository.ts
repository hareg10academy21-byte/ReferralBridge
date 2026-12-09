import type {
  CreateReferralData,
  DemoRole,
  ListReferralsQuery,
  ReferralDto,
  ReferralEventDto,
  ReferralSummaryDto,
} from '@referralbridge/shared';
import {
  INITIAL_REFERRAL_STATUS,
  type ReferralStatus,
} from '@referralbridge/shared';
import type { Prisma, Referral, ReferralEvent } from '@prisma/client';
import { getPrismaClient } from '../../config/prisma.js';

type ReferralWithEvents = Referral & { events: ReferralEvent[] };

function serializeEvent(event: ReferralEvent): ReferralEventDto {
  return {
    id: event.id,
    referralId: event.referralId,
    eventType: event.eventType,
    description: event.description,
    actorRole: event.actorRole as DemoRole,
    createdAt: event.createdAt.toISOString(),
  };
}

function serializeReferral(
  record: Referral,
  events?: ReferralEvent[],
): ReferralDto {
  return {
    id: record.id,
    referralCode: record.referralCode,
    patientName: record.patientName,
    patientAge: record.patientAge,
    gender: record.gender,
    referralReason: record.referralReason,
    requestedService: record.requestedService,
    urgency: record.urgency,
    sendingFacility: record.sendingFacility,
    receivingFacility: record.receivingFacility,
    clinicalNotes: record.clinicalNotes,
    status: record.status as ReferralStatus,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    ...(events ? { events: events.map(serializeEvent) } : {}),
  };
}

export interface ReferralRepository {
  createWithInitialEvent(params: {
    data: CreateReferralData;
    referralCode: string;
    actorRole: DemoRole;
  }): Promise<ReferralDto>;
  findAllAndSummarize(query: ListReferralsQuery): Promise<{
    referrals: ReferralDto[];
    summary: ReferralSummaryDto;
  }>;
  findByIdWithEvents(id: string): Promise<ReferralDto | null>;
}

export class PrismaReferralRepository implements ReferralRepository {
  async createWithInitialEvent(params: {
    data: CreateReferralData;
    referralCode: string;
    actorRole: DemoRole;
  }): Promise<ReferralDto> {
    const prisma = getPrismaClient();
    const { data, referralCode, actorRole } = params;

    const created: ReferralWithEvents = await prisma.$transaction(
      async (tx) => {
        const referral = await tx.referral.create({
          data: {
            referralCode,
            patientName: data.patientName,
            patientAge: data.patientAge ?? null,
            gender: data.gender ?? null,
            referralReason: data.referralReason,
            requestedService: data.requestedService,
            urgency: data.urgency,
            sendingFacility: data.sendingFacility,
            receivingFacility: data.receivingFacility,
            clinicalNotes: data.clinicalNotes ?? null,
            status: INITIAL_REFERRAL_STATUS,
          },
        });

        const event = await tx.referralEvent.create({
          data: {
            referralId: referral.id,
            eventType: 'REFERRAL_CREATED',
            description: `Referral ${referralCode} submitted from ${data.sendingFacility} to ${data.receivingFacility}.`,
            actorRole,
          },
        });

        return {
          ...referral,
          events: [event],
        };
      },
    );

    return serializeReferral(created, created.events);
  }

  async findAllAndSummarize(query: ListReferralsQuery): Promise<{
    referrals: ReferralDto[];
    summary: ReferralSummaryDto;
  }> {
    const prisma = getPrismaClient();

    const where: Prisma.ReferralWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.urgency) {
      where.urgency = query.urgency;
    }
    if (query.search) {
      where.OR = [
        { referralCode: { contains: query.search, mode: 'insensitive' } },
        { patientName: { contains: query.search, mode: 'insensitive' } },
        { requestedService: { contains: query.search, mode: 'insensitive' } },
        { sendingFacility: { contains: query.search, mode: 'insensitive' } },
        { receivingFacility: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [records, statusGroups] = await Promise.all([
      prisma.referral.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.referral.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const summary: ReferralSummaryDto = {
      total: 0,
      submitted: 0,
      accepted: 0,
      completed: 0,
    };

    for (const group of statusGroups) {
      const count = group._count._all;
      summary.total += count;
      if (group.status === 'SUBMITTED') summary.submitted = count;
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
        events: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!record) {
      return null;
    }

    return serializeReferral(record, record.events);
  }
}
