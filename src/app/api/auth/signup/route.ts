import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { signupSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`signup:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn thao tác đăng ký quá nhiều lần. Vui lòng thử lại sau 1 phút." },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cơ sở dữ liệu PostgreSQL chưa được cấu hình. Vui lòng gắn DATABASE_URL trên Vercel để bật đăng ký tài khoản.",
      },
      { status: 503 }
    );
  }

  try {
    const raw = await parseJsonBody(request);
    if (!raw.ok) {
      return NextResponse.json(
        { error: "Dữ liệu đăng ký không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = signupSchema.safeParse(raw.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Thông tin đăng ký không hợp lệ." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Địa chỉ email này đã được đăng ký trước đó." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        discordUsername: parsed.data.discordUsername || null,
        role: "USER",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/auth/signup]", error);
    return dbErrorResponse(error, "Không thể tạo tài khoản lúc này.");
  }
}
