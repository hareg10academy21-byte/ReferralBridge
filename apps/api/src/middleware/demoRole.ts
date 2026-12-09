import type { NextFunction, Request, Response } from 'express';
import {
  DEMO_ROLE_HEADER,
  ROLES,
  roleSchema,
  type Role,
} from '@referralbridge/shared';
import { BadRequestError, ForbiddenError } from '../utils/errors.js';

/**
 * TEMPORARY PROTOTYPE ROLE ISOLATION
 *
 * Reads the explicit `x-demo-role` header and validates it against the
 * shared Role allowlist. Retained only until RB-004 authentication is
 * implemented; NOT a production authentication or authorization mechanism.
 */
declare global {
  namespace Express {
    interface Request {
      demoRole?: Role;
    }
  }
}

export function extractDemoRole(req: Request, _res: Response, next: NextFunction): void {
  const rawHeader = req.header(DEMO_ROLE_HEADER);

  if (rawHeader === undefined || rawHeader.trim() === '') {
    next();
    return;
  }

  const parsed = roleSchema.safeParse(rawHeader.trim());
  if (!parsed.success) {
    next(
      new BadRequestError(
        `Invalid ${DEMO_ROLE_HEADER} header. Allowed roles: ${ROLES.join(', ')}.`,
        'INVALID_DEMO_ROLE',
      ),
    );
    return;
  }

  req.demoRole = parsed.data;
  next();
}

export function requireDemoRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.demoRole) {
      next(
        new ForbiddenError(
          `Missing ${DEMO_ROLE_HEADER} header. Select an active role (${allowedRoles.join(', ')}) to perform this action.`,
          'DEMO_ROLE_REQUIRED',
        ),
      );
      return;
    }

    if (!allowedRoles.includes(req.demoRole)) {
      next(
        new ForbiddenError(
          `Role '${req.demoRole}' is not permitted to perform this action. Required role: ${allowedRoles.join(' or ')}.`,
          'DEMO_ROLE_FORBIDDEN',
        ),
      );
      return;
    }

    next();
  };
}
