import { Router } from 'express';
import {
  createReferralSchema,
  listReferralsQuerySchema,
  referralIdParamSchema,
} from '@referralbridge/shared';
import { requireDemoRole } from '../../middleware/demoRole.js';
import { validateRequest } from '../../middleware/validate.js';
import {
  createReferralHandler,
  getReferralByIdHandler,
  listReferralsHandler,
} from './referrals.controller.js';

export const referralsRouter = Router();

referralsRouter.get(
  '/',
  validateRequest({ query: listReferralsQuerySchema }),
  listReferralsHandler,
);

referralsRouter.get(
  '/:id',
  validateRequest({ params: referralIdParamSchema }),
  getReferralByIdHandler,
);

referralsRouter.post(
  '/',
  requireDemoRole('SENDER_CLINICIAN'),
  validateRequest({ body: createReferralSchema }),
  createReferralHandler,
);
