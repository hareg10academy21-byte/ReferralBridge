import type { NextFunction, Request, Response } from 'express';
import type { AuthUserDto, Role } from '@referralbridge/shared';
import { getPrismaClient } from '../config/prisma.js';
import { AUTH_COOKIE_NAME } from '../utils/authCookies.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { verifyAuthToken } from '../utils/jwt.js';

export interface AuthenticatedUser extends AuthUserDto {
  active: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export type AuthUserLookup = (
  userId: string,
) => Promise<AuthenticatedUser | null>;

const defaultAuthUserLookup: AuthUserLookup = async (userId) => {
  const prisma = getPrismaClient();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      facilityId: true,
      departmentId: true,
      active: true,
    },
  });

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role as Role,
    facilityId: user.facilityId,
    departmentId: user.departmentId,
    active: user.active,
  };
};

let authUserLookup: AuthUserLookup = defaultAuthUserLookup;

/**
 * Test hook to inject a mocked DB user lookup without changing runtime flow.
 */
export function setAuthUserLookupForTests(lookup?: AuthUserLookup): void {
  authUserLookup = lookup ?? defaultAuthUserLookup;
}

/**
 * Authenticates requests strictly from the signed HttpOnly session cookie
 * and resolves the live user record from PostgreSQL.
 * Explicitly ignores `x-demo-role`, request-body user IDs, and client role claims.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (typeof token !== 'string' || token.trim().length === 0) {
      throw new UnauthorizedError(
        'Authentication is required.',
        'UNAUTHENTICATED',
      );
    }

    const payload = verifyAuthToken(token);
    const user = await authUserLookup(payload.sub);

    if (!user) {
      throw new UnauthorizedError(
        'Authenticated user account was not found.',
        'UNAUTHENTICATED',
      );
    }

    if (!user.active) {
      throw new ForbiddenError(
        'User account is inactive.',
        'ACCOUNT_INACTIVE',
      );
    }

    req.authUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function getAuthenticatedUser(req: Request): AuthenticatedUser {
  if (!req.authUser) {
    throw new UnauthorizedError(
      'Authentication is required.',
      'UNAUTHENTICATED',
    );
  }
  if (!req.authUser.active) {
    throw new ForbiddenError('User account is inactive.', 'ACCOUNT_INACTIVE');
  }
  return req.authUser;
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const user = getAuthenticatedUser(req);
      if (!allowedRoles.includes(user.role)) {
        throw new ForbiddenError(
          `Role '${user.role}' is not permitted to perform this action.`,
          'FORBIDDEN_ROLE',
        );
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireFacilityAssignment(user: AuthenticatedUser): string {
  if (!user.facilityId) {
    throw new ForbiddenError(
      'A facility assignment is required for this operation.',
      'FACILITY_ASSIGNMENT_REQUIRED',
    );
  }
  return user.facilityId;
}

export function requireDepartmentAssignment(user: AuthenticatedUser): string {
  if (!user.departmentId) {
    throw new ForbiddenError(
      'A department assignment is required for this operation.',
      'DEPARTMENT_ASSIGNMENT_REQUIRED',
    );
  }
  return user.departmentId;
}

export function assertFacilityAccess(
  user: AuthenticatedUser,
  targetFacilityId: string,
  options?: { allowedCrossFacilityRoles?: readonly Role[] },
): void {
  if (
    options?.allowedCrossFacilityRoles &&
    options.allowedCrossFacilityRoles.includes(user.role)
  ) {
    return;
  }

  const userFacilityId = requireFacilityAssignment(user);
  if (userFacilityId !== targetFacilityId) {
    throw new ForbiddenError(
      'Access to another facility resource is denied.',
      'FACILITY_ACCESS_DENIED',
    );
  }
}

export function assertDepartmentAccess(
  user: AuthenticatedUser,
  targetDepartmentId: string | null | undefined,
  targetFacilityId?: string,
): void {
  if (targetFacilityId) {
    assertFacilityAccess(user, targetFacilityId);
  }

  const userDepartmentId = requireDepartmentAssignment(user);
  if (!targetDepartmentId || userDepartmentId !== targetDepartmentId) {
    throw new ForbiddenError(
      'Access to another department resource is denied.',
      'DEPARTMENT_ACCESS_DENIED',
    );
  }
}

export function requireFacilityScope(
  resolveFacilityId: (req: Request) => string | undefined,
  options?: { allowedCrossFacilityRoles?: readonly Role[] },
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const user = getAuthenticatedUser(req);
      const targetFacilityId = resolveFacilityId(req);
      if (!targetFacilityId) {
        throw new ForbiddenError(
          'Target facility scope could not be resolved.',
          'FACILITY_ACCESS_DENIED',
        );
      }
      assertFacilityAccess(user, targetFacilityId, options);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireDepartmentScope(
  resolveScope: (req: Request) => {
    departmentId: string | null | undefined;
    facilityId?: string;
  },
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const user = getAuthenticatedUser(req);
      const { departmentId, facilityId } = resolveScope(req);
      assertDepartmentAccess(user, departmentId, facilityId);
      next();
    } catch (error) {
      next(error);
    }
  };
}
