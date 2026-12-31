import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const patchTicketSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  adminReply: z.string().trim().max(3000).optional(),
});

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  try {
    const tickets = await prisma.supportTicket.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ tickets });
  } catch (error) {
    return dbErrorResponse(error, "Không thể tải danh sách Ticket.");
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
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const parsed = patchTicketSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Cập nhật Ticket không hợp lệ." }, { status: 400 });
  }

  try {
    const ticket = await prisma.supportTicket.update({
      where: { id: parsed.data.id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.adminReply !== undefined
          ? { adminReply: parsed.data.adminReply }
          : {}),
      },
    });
    return NextResponse.json({ ticket });
  } catch (error) {
    return dbErrorResponse(error, "Không thể cập nhật Ticket.");
  }
}
