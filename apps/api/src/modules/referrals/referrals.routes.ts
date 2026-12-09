import { Router } from 'express';
import {
  createReferralSchema,
  listReferralsQuerySchema,
  referralIdParamSchema,
} from '@referralbridge/shared';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  createReferralHandler,
  getReferralByIdHandler,
  listReferralsHandler,
} from './referrals.controller.js';

export const referralsRouter = Router();

referralsRouter.get(
  '/',
  requireAuth,
  validateRequest({ query: listReferralsQuerySchema }),
  listReferralsHandler,
);

referralsRouter.get(
  '/:id',
  requireAuth,
  validateRequest({ params: referralIdParamSchema }),
  getReferralByIdHandler,
);

referralsRouter.post(
  '/',
  requireAuth,
  requireRole('SENDER_CLINICIAN'),
  validateRequest({ body: createReferralSchema }),
  createReferralHandler,
);
