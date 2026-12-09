import { Router } from 'express';
import type { HealthResponseDto } from '@referralbridge/shared';
import { checkDatabaseHealth } from '../config/prisma.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res, next) => {
  try {
    const database = await checkDatabaseHealth();
    const payload: HealthResponseDto = {
      status: 'ok',
      service: 'referralbridge-api',
      timestamp: new Date().toISOString(),
      database,
    };

    res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
});
