import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { dbErrorResponse } from "@/lib/api-utils";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`order-lookup:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn tra cứu đơn hàng quá nhanh. Vui lòng chờ 1 phút." },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Cơ sở dữ liệu chưa được cấu hình." },
      { status: 503 }
    );
  }

  try {
    const { orderNumber } = await context.params;
    const user = await getAuthenticatedUser();
    const { searchParams } = new URL(request.url);
    const emailParam = searchParams.get("email")?.trim().toLowerCase();

    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: {
          include: {
            product: {
              select: {
                slug: true,
                thumbnailUrl: true,
                discordTicketUrl: true,
                purchaseInstructions: true,
                estimatedDelivery: true,
              },
            },
          },
        },
        payment: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Không tìm thấy mã đơn hàng này." },
        { status: 404 }
      );
    }

    const isAdmin = user?.role === "ADMIN";
    const isOwner = Boolean(user && order.userId && order.userId === user.id);
    const matchesEmail = Boolean(
      emailParam && emailParam === order.customerEmail.toLowerCase()
    );

    if (!isAdmin && !isOwner && !matchesEmail) {
      return NextResponse.json(
        {
          error:
            "Vui lòng đăng nhập hoặc cung cấp đúng email đặt hàng để xem đơn này.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ order });
  } catch (error) {
    console.error("[GET /api/orders/[orderNumber]]", error);
    return dbErrorResponse(error, "Không thể tra cứu thông tin đơn hàng.");
  }
}
