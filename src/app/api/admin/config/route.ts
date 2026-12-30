import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { adminSiteConfigSchema } from "@/lib/validation";
import {
  isDiscordBotRestConfigured,
  isDiscordOAuthConfigured,
  isDiscordWebhookConfigured,
} from "@/lib/discord/client";
import { isStorageConfigured } from "@/lib/storage/s3";
import { getPaymentConfiguration } from "@/lib/payments/gateway";

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const config = await prisma.siteConfig.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });

  return NextResponse.json({
    config,
    integrations: {
      discordOAuthConfigured: isDiscordOAuthConfigured(),
      discordWebhookConfigured: isDiscordWebhookConfigured(),
      discordBotRestConfigured: isDiscordBotRestConfigured(),
      storageConfigured: isStorageConfigured(),
      paymentGatewayConfigured: getPaymentConfiguration().gatewayConfigured,
    },
  });
}

export async function PATCH(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const parsed = adminSiteConfigSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid configuration payload." },
      { status: 400 }
    );
  }

  const config = await prisma.siteConfig.upsert({
    where: { id: "default" },
    update: parsed.data,
    create: { id: "default", ...parsed.data },
  });

  return NextResponse.json({ config });
}
