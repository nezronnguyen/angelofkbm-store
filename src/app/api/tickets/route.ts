import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createTicketSchema } from "@/lib/validation";
import { generateTicketNumber } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { notifyDiscordSupportTicket } from "@/lib/discord/client";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ tickets: [], databaseConnected: false });
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  }

  try {
    const tickets = await prisma.supportTicket.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ tickets, databaseConnected: true });
  } catch (error) {
    console.error("[GET /api/tickets]", error);
    return dbErrorResponse(error, "Không thể tải danh sách Ticket.");
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ticket:${ip}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn gửi quá nhiều yêu cầu hỗ trợ. Vui lòng chờ 1 phút." },
      { status: 429 }
    );
  }

  try {
    const raw = await parseJsonBody(request);
    if (!raw.ok) {
      return NextResponse.json(
        { error: "Dữ liệu Ticket không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = createTicketSchema.safeParse(raw.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Thông tin Ticket hỗ trợ chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Cơ sở dữ liệu PostgreSQL chưa kết nối. Bạn vui lòng mở Ticket trực tiếp trong Server Discord ANGELOFBKM STUDIO để được hỗ trợ ngay 24/7.",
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
    return dbErrorResponse(error, "Không thể tạo Ticket hỗ trợ lúc này.");
  }
}
