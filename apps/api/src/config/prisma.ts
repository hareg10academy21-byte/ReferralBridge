import { PrismaClient } from '@prisma/client';
import { isDatabaseConfigured } from './env.js';
import { ServiceUnavailableError } from '../utils/errors.js';

let prismaInstance: PrismaClient | null = null;

/**
 * Returns the singleton PrismaClient when DATABASE_URL is configured.
 * Throws a controlled 503 ServiceUnavailableError when unconfigured so the
 * server can start safely and surface a clear API error.
 */
export function getPrismaClient(): PrismaClient {
  if (!isDatabaseConfigured()) {
    throw new ServiceUnavailableError(
      'Database is not configured. Set DATABASE_URL in .env to connect to Neon PostgreSQL.',
      'DATABASE_NOT_CONFIGURED',
    );
  }

  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  return prismaInstance;
}

export interface DatabaseHealthStatus {
  configured: boolean;
  connected: boolean;
  message?: string;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealthStatus> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      message: 'DATABASE_URL is not configured.',
    };
  }

  try {
    const client = getPrismaClient();
    await client.$queryRaw`SELECT 1`;
    return {
      configured: true,
      connected: true,
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      message:
        error instanceof Error
          ? 'Unable to reach PostgreSQL database.'
          : 'Database connection check failed.',
    };
  }
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
