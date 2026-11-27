import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma = global.__prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}

let isDbConnected = false;

export async function checkDbConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    isDbConnected = true;
    console.log('✅ PostgreSQL connected successfully via Prisma');
    return true;
  } catch (error) {
    isDbConnected = false;
    console.warn('⚠️ PostgreSQL connection failed. Operating in high-performance memory fallback mode.');
    return false;
  }
}

export function isDatabaseConnected(): boolean {
  return isDbConnected;
}
