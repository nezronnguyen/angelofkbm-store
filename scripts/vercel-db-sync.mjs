import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

function isValidPostgresUrl(raw) {
  if (!raw || raw.length < 12) return false;
  const lower = raw.toLowerCase();
  if (
    lower.includes("placeholder") ||
    lower.includes("user:password@host") ||
    lower.includes("@host:") ||
    lower.includes("example.com") ||
    lower.includes("[sensitive]")
  ) {
    return false;
  }
  try {
    const u = new URL(raw);
    if (u.protocol !== "postgresql:" && u.protocol !== "postgres:") return false;
    const host = u.hostname.toLowerCase();
    if (!host || host === "host" || host === "localhost" || host === "127.0.0.1") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (process.env.VERCEL !== "1" && process.env.FORCE_DB_SYNC !== "1") {
    console.log("[vercel-db-sync] Local build detected — skipping remote DB sync.");
    return;
  }

  const pooledUrl = process.env.DATABASE_URL?.trim();
  const directUrl =
    process.env.DATABASE_URL_UNPOOLED?.trim() ||
    process.env.POSTGRES_URL_NON_POOLING?.trim() ||
    pooledUrl;

  if (!isValidPostgresUrl(directUrl)) {
    console.warn("[vercel-db-sync] No valid PostgreSQL URL found — skipping DB sync.");
    return;
  }

  console.log("[vercel-db-sync] Valid PostgreSQL detected on Vercel — pushing Prisma schema...");
  execSync("npx prisma db push --skip-generate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: directUrl },
  });

  const prisma = new PrismaClient({
    datasources: { db: { url: directUrl } },
  });

  try {
    // Check whether the database has EVER been initialized (SiteConfig or any User exists).
    // Never re-seed demo products/categories if the admin intentionally deleted them!
    const [existingConfig, userCount] = await Promise.all([
      prisma.siteConfig.findUnique({ where: { id: "default" }, select: { id: true } }),
      prisma.user.count(),
    ]);

    if (!existingConfig && userCount === 0) {
      console.log("[vercel-db-sync] Brand-new empty database detected — running initial seed...");
      execSync("npx tsx prisma/seed.ts", {
        stdio: "inherit",
        env: { ...process.env, DATABASE_URL: directUrl },
      });
    } else {
      console.log(
        "[vercel-db-sync] Database already initialized — preserving admin catalog & deletions (will NOT re-seed)."
      );
      // Ensure SiteConfig & bootstrap admin account exist without overwriting edits
      await prisma.siteConfig.upsert({
        where: { id: "default" },
        update: {},
        create: {
          id: "default",
          siteName: "ANGELOFBKM STUDIO",
          slogan: "DREAM • CREATE • GROW",
          announcementText:
            "Chào mừng đến với ANGELOFBKM STUDIO — Hỗ trợ 24/24 qua Discord Ticket & Thanh toán VietQR tự động!",
          announcementActive: true,
          discordInviteUrl:
            process.env.NEXT_PUBLIC_DISCORD_INVITE ||
            "https://discord.gg/angelofbkm",
          discordTicketUrl:
            process.env.NEXT_PUBLIC_DISCORD_TICKET_URL ||
            "https://discord.gg/angelofbkm",
          discordWebhookEnabled: Boolean(process.env.DISCORD_WEBHOOK_URL),
          manualBankName: process.env.MANUAL_BANK_NAME || null,
          manualBankAccountName: process.env.MANUAL_BANK_ACCOUNT_NAME || null,
          manualBankAccountNumber:
            process.env.MANUAL_BANK_ACCOUNT_NUMBER || null,
        },
      });

      const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
      const adminPassword = process.env.ADMIN_SEED_PASSWORD?.trim();
      if (adminEmail && adminPassword && adminPassword.length >= 10) {
        const existingAdmin = await prisma.user.findUnique({
          where: { email: adminEmail },
          select: { id: true, role: true },
        });
        if (!existingAdmin) {
          const passwordHash = await bcrypt.hash(adminPassword, 12);
          await prisma.user.create({
            data: {
              email: adminEmail,
              name: "ANGELOFBKM Admin",
              passwordHash,
              role: "ADMIN",
            },
          });
          console.log(`[vercel-db-sync] Created bootstrap admin account for ${adminEmail}.`);
        } else if (existingAdmin.role !== "ADMIN") {
          await prisma.user.update({
            where: { id: existingAdmin.id },
            data: { role: "ADMIN" },
          });
        }
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("[vercel-db-sync] Non-fatal DB sync error:", err?.message || err);
  // Do not fail the entire Next.js build on transient DB wakeups
  process.exit(0);
});
