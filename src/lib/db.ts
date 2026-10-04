import { PrismaClient } from "@prisma/client";
const globalDb = globalThis as unknown as {
  prisma?: PrismaClient;
  ready?: Promise<void>;
};
export const db = globalDb.prisma ?? new PrismaClient();
globalDb.prisma = db;
export async function ready() {
  globalDb.ready ??= db.$connect().catch((error) => {
    globalDb.ready = undefined;
    throw error;
  });
  await globalDb.ready;
}
