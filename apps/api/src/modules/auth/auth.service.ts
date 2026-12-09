import bcrypt from 'bcryptjs';
import {
  normalizeEmail,
  type AuthUserDto,
  type LoginData,
} from '@referralbridge/shared';
import { ForbiddenError, UnauthorizedError } from '../../utils/errors.js';
import { signAuthToken } from '../../utils/jwt.js';
import {
  PrismaAuthRepository,
  type AuthRepository,
  type AuthUserRecord,
} from './auth.repository.js';

// Pre-computed dummy hash for constant-time comparison when email is unknown.
const DUMMY_BCRYPT_HASH =
  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export function serializeAuthUser(
  user: Pick<
    AuthUserRecord,
    'id' | 'fullName' | 'email' | 'role' | 'facilityId' | 'departmentId'
  >,
): AuthUserDto {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    facilityId: user.facilityId,
    departmentId: user.departmentId,
  };
}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository = new PrismaAuthRepository(),
  ) {}

  async login(
    input: LoginData,
  ): Promise<{ token: string; user: AuthUserDto }> {
    const email = normalizeEmail(input.email);
    const user = await this.repository.findByEmail(email);

    const hashToCompare = user ? user.passwordHash : DUMMY_BCRYPT_HASH;
    const passwordValid = await bcrypt.compare(input.password, hashToCompare);

    if (!user || !passwordValid) {
      throw new UnauthorizedError(
        'Invalid email or password.',
        'INVALID_CREDENTIALS',
      );
    }

    if (!user.active) {
      throw new ForbiddenError(
        'User account is inactive.',
        'ACCOUNT_INACTIVE',
      );
    }

    const token = signAuthToken({
      sub: user.id,
      role: user.role,
    });

    return {
      token,
      user: serializeAuthUser(user),
    };
  }
}

export const authService = new AuthService();
