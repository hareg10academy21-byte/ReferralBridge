import { Router } from 'express';
import { authRouter, meRouter } from '../modules/auth/auth.routes.js';
import { referralsRouter } from '../modules/referrals/referrals.routes.js';
import { healthRouter } from './health.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/me', meRouter);
apiRouter.use('/referrals', referralsRouter);
