import { createApp } from './app.js';
import {
  assertSecureRuntimeConfig,
  env,
  isDatabaseConfigured,
} from './config/env.js';
import { disconnectPrisma } from './config/prisma.js';

assertSecureRuntimeConfig();

const app = createApp();

const server = app.listen(env.API_PORT, () => {
  console.log(
    `[referralbridge-api] Listening on http://localhost:${env.API_PORT}`,
  );
  if (!isDatabaseConfigured()) {
    console.warn(
      '[referralbridge-api] WARNING: DATABASE_URL is not configured. /api/health works, but database-backed endpoints will return 503 until Neon PostgreSQL is configured.',
    );
  }
});

async function shutdown(signal: string) {
  console.log(`[referralbridge-api] Received ${signal}, shutting down...`);
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
