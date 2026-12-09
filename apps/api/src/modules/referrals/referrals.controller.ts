import type { NextFunction, Request, Response } from 'express';
import type {
  CreateReferralData,
  ListReferralsQuery,
} from '@referralbridge/shared';
import { referralService } from './referrals.service.js';

export async function createReferralHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const payload = req.body as CreateReferralData;
    const actorRole = req.demoRole ?? 'HEALTH_WORKER';
    const referral = await referralService.createReferral(payload, actorRole);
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
