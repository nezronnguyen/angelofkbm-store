import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { dbErrorResponse } from "@/lib/api-utils";

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  try {
    const orders = await prisma.order.findMany({
      include: {
        items: true,
        payment: true,
        user: { select: { id: true, name: true, email: true, discordUsername: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ orders });
  } catch (error) {
    return dbErrorResponse(error, "Không thể tải danh sách đơn hàng.");
  }
}
