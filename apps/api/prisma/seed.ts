import { env } from '../src/config/env.js';
import { disconnectPrisma, getPrismaClient } from '../src/config/prisma.js';
import { seedDemoData } from '../src/db/demoSeed.js';

async function main(): Promise<void> {
  const prisma = getPrismaClient();

  const summary = await prisma.$transaction(async (tx) => {
    return seedDemoData(tx, {
      demoPassword: env.DEMO_USER_PASSWORD,
      nodeEnv: env.NODE_ENV,
      appEnv: process.env.APP_ENV,
      vercelEnv: process.env.VERCEL_ENV,
      allowInProduction: env.ALLOW_DEMO_SEED_IN_PRODUCTION === 'true',
    });
  });

  console.log('[referralbridge] Demo seed completed:', JSON.stringify(summary));
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[referralbridge] Demo seed failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
