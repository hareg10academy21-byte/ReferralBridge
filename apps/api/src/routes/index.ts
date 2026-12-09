import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { referralsRouter } from '../modules/referrals/referrals.routes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/referrals', referralsRouter);
