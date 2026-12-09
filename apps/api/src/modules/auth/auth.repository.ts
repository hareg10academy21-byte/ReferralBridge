import type { Role } from '@referralbridge/shared';
import { getPrismaClient } from '../../config/prisma.js';

export interface AuthUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  role: Role;
  facilityId: string | null;
  departmentId: string | null;
  active: boolean;
}

export interface AuthRepository {
  findByEmail(email: string): Promise<AuthUserRecord | null>;
}

export class PrismaAuthRepository implements AuthRepository {
  async findByEmail(email: string): Promise<AuthUserRecord | null> {
    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        fullName: true,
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
      ...user,
      role: user.role as Role,
    };
  }
}
