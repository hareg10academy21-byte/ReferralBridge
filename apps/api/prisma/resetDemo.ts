import { env, isDatabaseConfigured } from '../src/config/env.js';
import { disconnectPrisma, getPrismaClient } from '../src/config/prisma.js';
import { resetDemoData } from '../src/db/demoSeed.js';

async function main(): Promise<void> {
  const prisma = getPrismaClient();

  const summary = await resetDemoData(prisma, {
    nodeEnv: env.NODE_ENV,
    appEnv: process.env.APP_ENV,
    vercelEnv: process.env.VERCEL_ENV,
    args: process.argv.slice(2),
    databaseConfigured: isDatabaseConfigured(),
    demoPassword: env.DEMO_USER_PASSWORD,
  });

  console.log('[referralbridge] Demo reset completed:', JSON.stringify(summary));
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[referralbridge] Demo reset aborted: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
