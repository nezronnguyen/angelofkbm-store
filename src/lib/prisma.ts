import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Strictly validates DATABASE_URL so placeholder template strings (like USER:PASSWORD@HOST)
 * or localhost URLs running inside Vercel serverless never trigger uncaught P1001 crashes.
 */
export function isDatabaseConfigured(): boolean {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw || raw.length < 12) return false;
  const lower = raw.toLowerCase();
  if (
    lower.includes("placeholder") ||
    lower.includes("user:password@host") ||
    lower.includes("@host:") ||
    lower.includes("example.com")
  ) {
    return false;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "host") return false;
    // Vercel serverless functions cannot connect to a local PC database
    if (
      process.env.VERCEL === "1" &&
      (host === "localhost" || host === "127.0.0.1" || host === "::1")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function checkDatabaseConnection(): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
