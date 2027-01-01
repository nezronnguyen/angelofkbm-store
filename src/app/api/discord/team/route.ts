import { NextResponse } from "next/server";
import {
  getDiscordGuildStats,
  getDiscordTeamMembers,
} from "@/lib/discord/studio";

export const dynamic = "force-dynamic";

export async function GET() {
  const [members, guild] = await Promise.all([
    getDiscordTeamMembers(),
    getDiscordGuildStats(),
  ]);
  return NextResponse.json({ members, guild });
}
