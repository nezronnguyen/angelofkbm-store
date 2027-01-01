import { NextResponse } from "next/server";
import { checkDatabaseConnection } from "@/lib/prisma";
import { isDiscordBotRestConfigured } from "@/lib/discord/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbOk = await checkDatabaseConnection();
  return NextResponse.json(
    {
      status: "ok",
      service: "ANGELOFBKM STUDIO Website",
      website: "online",
      database: dbOk ? "connected" : "disconnected",
      discordRestApi: isDiscordBotRestConfigured() ? "configured" : "missing",
      runtime: process.env.VERCEL ? "vercel-serverless" : "node-server",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
