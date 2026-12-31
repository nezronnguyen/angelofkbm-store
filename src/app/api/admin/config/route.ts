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
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  try {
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
  } catch (error) {
    return dbErrorResponse(error, "Không thể tải cấu hình website.");
  }
}

export async function PATCH(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu cấu hình không hợp lệ." }, { status: 400 });
  }

  const parsed = adminSiteConfigSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Cấu hình website không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const config = await prisma.siteConfig.upsert({
      where: { id: "default" },
      update: parsed.data,
      create: { id: "default", ...parsed.data },
    });

    return NextResponse.json({ config });
  } catch (error) {
    return dbErrorResponse(error, "Không thể lưu cấu hình website.");
  }
}
