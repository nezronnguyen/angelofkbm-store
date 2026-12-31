import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Tên hiển thị cần ít nhất 2 ký tự").max(80).optional(),
  discordUsername: z.string().trim().max(64).nullable().optional(),
});

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Cơ sở dữ liệu chưa được cấu hình." },
      { status: 503 }
    );
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json(
      { error: "Dữ liệu cập nhật không hợp lệ." },
      { status: 400 }
    );
  }

  const parsed = updateProfileSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Thông tin hồ sơ chưa hợp lệ.",
      },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.discordUsername !== undefined
          ? { discordUsername: parsed.data.discordUsername || null }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        discordId: true,
        discordUsername: true,
        discordAvatar: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("[PATCH /api/profile]", error);
    return dbErrorResponse(error, "Không thể cập nhật hồ sơ lúc này.");
  }
}
