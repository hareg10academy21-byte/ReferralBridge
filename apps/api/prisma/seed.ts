import { disconnectPrisma, getPrismaClient } from '../src/config/prisma.js';
import { seedDemoData } from '../src/db/demoSeed.js';

async function main(): Promise<void> {
  const prisma = getPrismaClient();

  const summary = await prisma.$transaction(async (tx) => {
    return seedDemoData(tx);
  });

  console.log('[referralbridge] Demo seed completed:', JSON.stringify(summary));
}

main()
  .catch((error: unknown) => {
    console.error('[referralbridge] Demo seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
