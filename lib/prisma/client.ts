// lib/prisma/client.ts
import { PrismaClient } from "@prisma/client";

export const isDatabaseConfigured = Boolean(process.env.DATABASE_URL?.trim());

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      isDatabaseConfigured && process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : [],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
