import type { NextFunction, Request, Response } from 'express';
import {
  DEMO_ROLE_HEADER,
  demoRoleSchema,
  type DemoRole,
} from '@referralbridge/shared';
import { BadRequestError, ForbiddenError } from '../utils/errors.js';

/**
 * HACKATHON DEMO ROLE ISOLATION
 *
 * Reads the explicit `x-demo-role` header and validates it against the
 * shared DemoRole allowlist. This is strictly a demonstration convenience
 * and MUST be replaced by verified authentication/session middleware before
 * any real clinical or production deployment.
 */
declare global {
  namespace Express {
    interface Request {
      demoRole?: DemoRole;
    }
  }
}

export function extractDemoRole(req: Request, _res: Response, next: NextFunction): void {
  const rawHeader = req.header(DEMO_ROLE_HEADER);

  if (rawHeader === undefined || rawHeader.trim() === '') {
    next();
    return;
  }

  const parsed = demoRoleSchema.safeParse(rawHeader.trim());
  if (!parsed.success) {
    next(
      new BadRequestError(
        `Invalid ${DEMO_ROLE_HEADER} header. Allowed demo roles: HEALTH_WORKER, HOSPITAL_DESK, LAB_STAFF.`,
        'INVALID_DEMO_ROLE',
      ),
    );
    return;
  }

  req.demoRole = parsed.data;
  next();
}

export function requireDemoRole(...allowedRoles: DemoRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.demoRole) {
      next(
        new ForbiddenError(
          `Missing ${DEMO_ROLE_HEADER} header. Select an active demo role (${allowedRoles.join(', ')}) to perform this action.`,
          'DEMO_ROLE_REQUIRED',
        ),
      );
      return;
    }

    if (!allowedRoles.includes(req.demoRole)) {
      next(
        new ForbiddenError(
          `Demo role '${req.demoRole}' is not permitted to perform this action. Required role: ${allowedRoles.join(' or ')}.`,
          'DEMO_ROLE_FORBIDDEN',
        ),
      );
      return;
    }

    next();
  };
}
