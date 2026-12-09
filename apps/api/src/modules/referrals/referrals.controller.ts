import type { NextFunction, Request, Response } from 'express';
import type {
  CreateReferralData,
  ListReferralsQuery,
} from '@referralbridge/shared';
import { getAuthenticatedUser } from '../../middleware/auth.js';
import { referralService } from './referrals.service.js';

export async function createReferralHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authUser = getAuthenticatedUser(req);
    const payload = req.body as CreateReferralData;
    const referral = await referralService.createReferral(payload, authUser);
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
    const authUser = getAuthenticatedUser(req);
    const query = req.query as ListReferralsQuery;
    const result = await referralService.listReferrals(query, authUser);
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
    const authUser = getAuthenticatedUser(req);
    const result = await referralService.getReferralById(
      req.params.id,
      authUser,
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
