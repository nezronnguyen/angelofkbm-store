import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const patchUserSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["USER", "MODERATOR", "ADMIN"]).optional(),
  suspended: z.boolean().optional(),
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
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        suspended: true,
        discordId: true,
        discordUsername: true,
        createdAt: true,
        _count: { select: { orders: true, reviews: true, tickets: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ users });
  } catch (error) {
    return dbErrorResponse(error, "Không thể tải danh sách thành viên.");
  }
}

export async function PATCH(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok || !authResult.user) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const parsed = patchUserSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu cập nhật thành viên không hợp lệ." }, { status: 400 });
  }

  if (parsed.data.userId === authResult.user.id) {
    return NextResponse.json(
      { error: "Bạn không thể tự thay đổi quyền Admin hoặc tự khóa tài khoản của mình." },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.user.update({
      where: { id: parsed.data.userId },
      data: {
        ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
        ...(parsed.data.suspended !== undefined
          ? { suspended: parsed.data.suspended }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        suspended: true,
        discordUsername: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return dbErrorResponse(error, "Không thể cập nhật thông tin thành viên.");
  }
}
