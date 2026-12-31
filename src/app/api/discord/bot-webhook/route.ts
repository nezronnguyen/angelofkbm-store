import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { verifyExternalBotRequest } from "@/lib/discord/client";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const botActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("lookup_order"),
    orderNumber: z.string().min(4),
  }),
  z.object({
    action: z.literal("attach_ticket_channel"),
    ticketNumber: z.string().min(4),
    discordChannelUrl: z.string().url(),
  }),
]);

/**
 * Authenticated bridge endpoint for an external persistent Discord Gateway Bot
 * (deployed separately outside Vercel serverless functions — see /discord-bot).
 */
export async function POST(request: Request) {
  const secret =
    request.headers.get("x-aobkm-bot-secret") ||
    request.headers.get("x-akbm-bot-secret");
  if (!verifyExternalBotRequest(secret)) {
    return NextResponse.json({ error: "Unauthorized bot secret." }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = botActionSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bot payload." }, { status: 400 });
  }

  try {
    if (parsed.data.action === "lookup_order") {
      const order = await prisma.order.findUnique({
        where: { orderNumber: parsed.data.orderNumber },
        select: {
          orderNumber: true,
          status: true,
          deliveryStatus: true,
          totalCents: true,
          paymentMethod: true,
          discordUsername: true,
          createdAt: true,
          payment: { select: { status: true, verifiedAt: true } },
          items: { select: { productName: true, quantity: true } },
        },
      });
      if (!order) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      return NextResponse.json({ order });
    }

    if (parsed.data.action === "attach_ticket_channel") {
      const updated = await prisma.supportTicket.update({
        where: { ticketNumber: parsed.data.ticketNumber },
        data: {
          discordChannelUrl: parsed.data.discordChannelUrl,
          status: "IN_PROGRESS",
        },
      });
      return NextResponse.json({ ticket: updated });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    return dbErrorResponse(error, "Bot webhook database error.");
  }
}
