import type { CookieOptions } from 'express';

export const AUTH_COOKIE_NAME = 'rb_session' as const;
export const AUTH_COOKIE_MAX_AGE_MS = 8 * 60 * 60 * 1000;

/**
 * Cookie options intentionally omit `domain` so the cookie stays scoped
 * to the Vercel frontend origin (via `/api/*` rewrite) or API host and
 * is never pinned to a Render backend hostname.
 */
export function getAuthCookieOptions(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): CookieOptions {
  return {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  };
}

export function getClearAuthCookieOptions(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): CookieOptions {
  return {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
  };
}
