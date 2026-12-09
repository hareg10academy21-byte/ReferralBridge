import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local apps/api/.env first, then workspace root .env if present.
const candidateEnvPaths = [
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../../../../.env'),
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),
  DATABASE_URL: z.string().trim().optional(),
  DIRECT_URL: z.string().trim().optional(),
  JWT_SECRET: z.string().trim().optional(),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('8h'),
  DEMO_USER_PASSWORD: z.string().optional(),
  ALLOW_DEMO_SEED_IN_PRODUCTION: z
    .enum(['true', 'false'])
    .default('false'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = parsed.data;

const INSECURE_SECRET_MARKERS = [
  'change_me',
  'changeme',
  'replace_me',
  'your-secret',
  'secret-key',
  'placeholder',
];

export function isDatabaseConfigured(): boolean {
  const url = (process.env.DATABASE_URL ?? env.DATABASE_URL)?.trim();
  if (!url) return false;
  if (url.includes('USER:PASSWORD@HOST')) return false;
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

export function isJwtSecretStrong(secret: string | undefined): boolean {
  const trimmed = secret?.trim() ?? '';
  if (trimmed.length < 32) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  return !INSECURE_SECRET_MARKERS.some((marker) => lower.includes(marker));
}

export function getJwtSecret(): string {
  const secret = (process.env.JWT_SECRET ?? env.JWT_SECRET)?.trim();
  const nodeEnv = process.env.NODE_ENV ?? env.NODE_ENV;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }

  if (nodeEnv === 'production' && !isJwtSecretStrong(secret)) {
    throw new Error(
      'JWT_SECRET must be at least 32 characters and non-placeholder in production.',
    );
  }

  return secret;
}

export function getAllowedOrigins(): string[] {
  const raw = process.env.CLIENT_ORIGIN ?? env.CLIENT_ORIGIN;
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Fails application startup in production when required security secrets or
 * origin configurations are missing or insecure.
 */
export function assertSecureRuntimeConfig(): void {
  const nodeEnv = process.env.NODE_ENV ?? env.NODE_ENV;
  if (nodeEnv !== 'production') {
    return;
  }

  const jwtSecret = (process.env.JWT_SECRET ?? env.JWT_SECRET)?.trim();
  if (!isJwtSecretStrong(jwtSecret)) {
    throw new Error(
      'Startup aborted: JWT_SECRET must be set to a strong secret (>= 32 characters) in production.',
    );
  }

  if (!isDatabaseConfigured()) {
    throw new Error(
      'Startup aborted: DATABASE_URL must be configured in production.',
    );
  }

  const origins = getAllowedOrigins();
  if (origins.length === 0 || origins.includes('*')) {
    throw new Error(
      'Startup aborted: CLIENT_ORIGIN must specify explicit origin(s) without wildcards in production.',
    );
  }
}
