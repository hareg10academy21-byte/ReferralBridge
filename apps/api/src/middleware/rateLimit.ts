import type { NextFunction, Request, Response } from 'express';
import { normalizeEmail } from '@referralbridge/shared';
import { TooManyRequestsError } from '../utils/errors.js';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxAttempts: number;
}

export function createLoginRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, RateLimitBucket>();

  const middleware = (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rawEmail =
      typeof (req.body as { email?: unknown } | undefined)?.email === 'string'
        ? normalizeEmail((req.body as { email: string }).email)
        : '';
    const key = `${ip}:${rawEmail}`;

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, {
        count: 1,
        resetAt: now + options.windowMs,
      });
      next();
      return;
    }

    if (existing.count >= options.maxAttempts) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );
      res.setHeader('Retry-After', String(retryAfterSeconds));
      next(
        new TooManyRequestsError(
          'Too many login attempts. Please wait before trying again.',
          'RATE_LIMIT_EXCEEDED',
        ),
      );
      return;
    }

    existing.count += 1;
    next();
  };

  middleware.reset = (): void => {
    buckets.clear();
  };

  return middleware;
}

export const loginRateLimiter = createLoginRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
});
