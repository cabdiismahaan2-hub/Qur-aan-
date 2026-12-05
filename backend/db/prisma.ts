import { PrismaClient } from '@prisma/client';

declare global {
  var __albayanPrisma: PrismaClient | undefined;
}

export function getPrismaClient(): PrismaClient {
  if (!global.__albayanPrisma) {
    global.__albayanPrisma = new PrismaClient({
      log: process.env.NODE_ENV === 'production' ? ['error'] : ['warn', 'error'],
    });
  }
  return global.__albayanPrisma;
}
