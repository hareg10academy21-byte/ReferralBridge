import { Prisma } from '@prisma/client';
import type {
  CreateReferralData,
  ListReferralsQuery,
  ReferralDetailResponseDto,
  ReferralDto,
  ReferralListResponseDto,
} from '@referralbridge/shared';
import { NotFoundError } from '../../utils/errors.js';
import { generateReferralCode } from '../../utils/referralCode.js';
import {
  PrismaReferralRepository,
  type ReferralRepository,
} from './referrals.repository.js';

export class ReferralService {
  constructor(
    private readonly repository: ReferralRepository = new PrismaReferralRepository(),
    private readonly codeGenerator: () => string = generateReferralCode,
  ) {}

  async createReferral(
    data: CreateReferralData,
    createdBy: string,
  ): Promise<ReferralDto> {
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const publicReferralId = this.codeGenerator();
      try {
        return await this.repository.createWithInitialEvent({
          data,
          publicReferralId,
          createdBy,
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
  ): Promise<ReferralListResponseDto> {
    return this.repository.findAllAndSummarize(query);
  }

  async getReferralById(id: string): Promise<ReferralDetailResponseDto> {
    const referral = await this.repository.findByIdWithEvents(id);
    if (!referral) {
      throw new NotFoundError(
        `Referral '${id}' was not found.`,
        'REFERRAL_NOT_FOUND',
      );
    }

    return { referral };
  }
}

export const referralService = new ReferralService();
