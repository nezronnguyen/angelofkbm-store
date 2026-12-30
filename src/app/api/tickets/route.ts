import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createTicketSchema } from "@/lib/validation";
import { generateTicketNumber } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { notifyDiscordSupportTicket } from "@/lib/discord/client";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ tickets: [], databaseConnected: false });
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tickets = await prisma.supportTicket.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ tickets, databaseConnected: true });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ticket:${ip}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many support requests. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid support ticket input." },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "PostgreSQL database is not configured yet. Please open a ticket directly in our Discord server while DATABASE_URL is being provisioned.",
        },
        { status: 503 }
      );
    }

    const user = await getAuthenticatedUser();
    const ticketNumber = generateTicketNumber();

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        userId: user?.id ?? null,
        email: parsed.data.email.toLowerCase(),
        discordUsername:
          parsed.data.discordUsername?.trim() || user?.discordUsername || null,
        subject: parsed.data.subject,
        category: parsed.data.category,
        priority: parsed.data.priority,
        message: parsed.data.message,
      },
    });

    await notifyDiscordSupportTicket({
      ticketNumber: ticket.ticketNumber,
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      email: ticket.email,
      discordUsername: ticket.discordUsername,
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/tickets]", error);
    return NextResponse.json(
      { error: "Unable to create support ticket right now." },
      { status: 500 }
    );
  }
}
