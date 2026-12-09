import type { NextFunction, Request, Response } from 'express';
import type {
  CreateReferralData,
  ListReferralsQuery,
} from '@referralbridge/shared';
import { DEMO_SEED_IDS } from '../../db/demoSeed.js';
import { referralService } from './referrals.service.js';

export async function createReferralHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const payload = req.body as CreateReferralData;
    const actorUserId = DEMO_SEED_IDS.users.nurseHana;
    const referral = await referralService.createReferral(payload, actorUserId);
    res.status(201).json({ referral });
  } catch (error) {
    next(error);
  }
}

export async function listReferralsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as ListReferralsQuery;
    const result = await referralService.listReferrals(query);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getReferralByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await referralService.getReferralById(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
