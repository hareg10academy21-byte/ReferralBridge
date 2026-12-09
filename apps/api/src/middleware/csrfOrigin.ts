import type { NextFunction, Request, Response } from 'express';
import { getAllowedOrigins } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../utils/authCookies.js';
import { ForbiddenError } from '../utils/errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseOriginFromHeader(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function getEffectiveRequestOrigin(req: Request): string | null {
  const forwardedHost = req.header('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.get('host');
  if (!host) return null;

  const forwardedProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim();
  const protocol = forwardedProto || req.protocol || 'http';
  return `${protocol}://${host}`;
}

/**
 * Validates request origin on state-changing HTTP requests to protect cookie-
 * authenticated endpoints (including `/api/auth/logout` and mutations) against
 * cross-site request forgery.
 */
export function requireTrustedOrigin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const secFetchSite = req.header('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    next(
      new ForbiddenError(
        'Cross-site state-changing request rejected.',
        'ORIGIN_FORBIDDEN',
      ),
    );
    return;
  }

  const originHeader = req.header('origin');
  const refererHeader = req.header('referer');
  const requestSourceOrigin =
    parseOriginFromHeader(originHeader) ??
    parseOriginFromHeader(refererHeader);

  if (originHeader && !parseOriginFromHeader(originHeader)) {
    next(new ForbiddenError('Malformed Origin header.', 'ORIGIN_FORBIDDEN'));
    return;
  }

  if (requestSourceOrigin) {
    const allowed = new Set(getAllowedOrigins());
    const selfOrigin = getEffectiveRequestOrigin(req);
    if (selfOrigin) {
      allowed.add(selfOrigin);
    }

    if (!allowed.has(requestSourceOrigin)) {
      next(
        new ForbiddenError(
          'Untrusted request origin.',
          'ORIGIN_FORBIDDEN',
        ),
      );
      return;
    }

    next();
    return;
  }

  // In production, reject cookie-authenticated or logout browser requests that
  // lack both Origin and Referer headers.
  const hasSessionCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  if (process.env.NODE_ENV === 'production' && hasSessionCookie) {
    next(
      new ForbiddenError(
        'Origin or Referer header is required for state-changing requests.',
        'ORIGIN_REQUIRED',
      ),
    );
    return;
  }

  next();
}
