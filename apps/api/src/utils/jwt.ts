import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Role } from '@referralbridge/shared';
import { env, getJwtSecret } from '../config/env.js';
import { UnauthorizedError } from './errors.js';

export interface AuthJwtPayload {
  sub: string;
  role: Role;
  iat?: number;
  exp?: number;
}

export function signAuthToken(
  payload: { sub: string; role: Role },
  expiresIn: string = env.JWT_EXPIRES_IN,
): string {
  const secret = getJwtSecret();
  const options: SignOptions = {
    algorithm: 'HS256',
    expiresIn: expiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: payload.sub, role: payload.role }, secret, options);
}

export function verifyAuthToken(token: string): AuthJwtPayload {
  let secret: string;
  try {
    secret = getJwtSecret();
  } catch {
    throw new UnauthorizedError(
      'Authentication verification failed.',
      'UNAUTHENTICATED',
    );
  }

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
    });

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      decoded.sub.trim().length === 0 ||
      typeof (decoded as { role?: unknown }).role !== 'string'
    ) {
      throw new UnauthorizedError('Invalid session token.', 'UNAUTHENTICATED');
    }

    return {
      sub: decoded.sub,
      role: (decoded as { role: Role }).role,
      iat: decoded.iat,
      exp: decoded.exp,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError(
      'Invalid or expired session.',
      'UNAUTHENTICATED',
    );
  }
}
