import { Prisma } from '@prisma/client';
import type {
  CreateReferralData,
  ListReferralsQuery,
  ReferralDetailResponseDto,
  ReferralDto,
  ReferralListResponseDto,
} from '@referralbridge/shared';
import {
  assertDepartmentAccess,
  requireDepartmentAssignment,
  requireFacilityAssignment,
  type AuthenticatedUser,
} from '../../middleware/auth.js';
import { ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { generateReferralCode } from '../../utils/referralCode.js';
import {
  PrismaReferralRepository,
  type ReferralAccessScope,
  type ReferralRepository,
} from './referrals.repository.js';

function resolveReadScope(authUser: AuthenticatedUser): ReferralAccessScope {
  if (authUser.role === 'PATIENT') {
    throw new ForbiddenError(
      'Patient accounts cannot list facility referrals.',
      'FORBIDDEN_ROLE',
    );
  }

  const facilityId = requireFacilityAssignment(authUser);
  if (authUser.role === 'DEPARTMENT_WORKER') {
    const departmentId = requireDepartmentAssignment(authUser);
    return { facilityId, departmentId };
  }

  return { facilityId };
}

function assertReferralReadAccess(
  authUser: AuthenticatedUser,
  referral: ReferralDto,
): void {
  if (authUser.role === 'PATIENT') {
    throw new ForbiddenError(
      'Patient accounts cannot access facility referral records here.',
      'FORBIDDEN_ROLE',
    );
  }

  const userFacilityId = requireFacilityAssignment(authUser);
  const belongsToFacility =
    referral.senderFacilityId === userFacilityId ||
    referral.receiverFacilityId === userFacilityId;

  if (!belongsToFacility) {
    throw new ForbiddenError(
      'Access to another facility referral is denied.',
      'FACILITY_ACCESS_DENIED',
    );
  }

  if (authUser.role === 'DEPARTMENT_WORKER') {
    assertDepartmentAccess(
      authUser,
      referral.requestedDepartmentId,
      referral.receiverFacilityId,
    );
  }
}

export class ReferralService {
  constructor(
    private readonly repository: ReferralRepository = new PrismaReferralRepository(),
    private readonly codeGenerator: () => string = generateReferralCode,
  ) {}

  async createReferral(
    data: CreateReferralData,
    authUser: AuthenticatedUser,
  ): Promise<ReferralDto> {
    if (authUser.role !== 'SENDER_CLINICIAN') {
      throw new ForbiddenError(
        'Only SENDER_CLINICIAN accounts can create referrals.',
        'FORBIDDEN_ROLE',
      );
    }

    const senderFacilityId = requireFacilityAssignment(authUser);
    if (data.senderFacilityId && data.senderFacilityId !== senderFacilityId) {
      throw new ForbiddenError(
        'Cannot create a referral on behalf of another facility.',
        'FACILITY_ACCESS_DENIED',
      );
    }

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const publicReferralId = this.codeGenerator();
      try {
        return await this.repository.createWithInitialEvent({
          data,
          senderFacilityId,
          publicReferralId,
          createdBy: authUser.id,
        });
      } catch (error) {
        const isUniqueCodeCollision =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002';

        if (!isUniqueCodeCollision || attempt === maxAttempts) {
          throw error;
        }
      }
    }

    throw new Error('Failed to generate a unique referral ID.');
  }

  async listReferrals(
    query: ListReferralsQuery,
    authUser: AuthenticatedUser,
  ): Promise<ReferralListResponseDto> {
    const scope = resolveReadScope(authUser);
    return this.repository.findAllAndSummarize(query, scope);
  }

  async getReferralById(
    id: string,
    authUser: AuthenticatedUser,
  ): Promise<ReferralDetailResponseDto> {
    const scope = resolveReadScope(authUser);
    const referral = await this.repository.findByIdWithEvents(id);
    if (!referral) {
      throw new NotFoundError(
        `Referral '${id}' was not found.`,
        'REFERRAL_NOT_FOUND',
      );
    }

    assertReferralReadAccess(authUser, referral);
    void scope;
    return { referral };
  }
}

export const referralService = new ReferralService();
