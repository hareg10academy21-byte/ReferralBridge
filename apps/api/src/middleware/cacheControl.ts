import type { NextFunction, Request, Response } from 'express';

/**
 * Prevents browsers and intermediary caches from storing authentication
 * responses or authenticated user-context payloads.
 */
export function noStoreCache(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, private',
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
}
