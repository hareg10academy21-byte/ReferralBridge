import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const p = new PrismaClient();
try {
  const r = await p.$queryRaw`SELECT 1 as ok`;
  console.log('QUERY SUCCESS:', r);
} catch (e) {
  console.error('QUERY FAILED:', e);
} finally {
  await p.$disconnect();
}
