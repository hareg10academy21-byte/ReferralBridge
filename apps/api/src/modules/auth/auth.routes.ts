import { Router } from 'express';
import { loginSchema } from '@referralbridge/shared';
import { requireAuth } from '../../middleware/auth.js';
import { noStoreCache } from '../../middleware/cacheControl.js';
import { loginRateLimiter } from '../../middleware/rateLimit.js';
import { validateRequest } from '../../middleware/validate.js';
import { loginHandler, logoutHandler, meHandler } from './auth.controller.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  noStoreCache,
  loginRateLimiter,
  validateRequest({ body: loginSchema }),
  loginHandler,
);

authRouter.post('/logout', noStoreCache, logoutHandler);

export const meRouter = Router();

meRouter.get('/', noStoreCache, requireAuth, meHandler);
