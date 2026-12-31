import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { dbErrorResponse } from "@/lib/api-utils";

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Vui lòng đăng nhập." : "Bạn không có quyền quản trị." },
      { status: authResult.status }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Cơ sở dữ liệu chưa được cấu hình." },
      { status: 503 }
    );
  }

  try {
    const [
      paidRevenue,
      totalOrders,
      pendingOrders,
      totalUsers,
      totalProducts,
      openTickets,
      recentOrders,
      recentTickets,
    ] = await Promise.all([
      prisma.payment.aggregate({
        where: { status: "PAID" },
        _sum: { amountCents: true },
      }),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.user.count(),
      prisma.product.count(),
      prisma.supportTicket.count({
        where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
      }),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          payment: true,
          items: { select: { productName: true, quantity: true } },
        },
      }),
      prisma.supportTicket.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      stats: {
        totalRevenueCents: paidRevenue._sum.amountCents ?? 0,
        totalOrders,
        pendingOrders,
        totalUsers,
        totalProducts,
        openTickets,
      },
      recentOrders,
      recentTickets,
    });
  } catch (error) {
    console.error("[GET /api/admin/overview]", error);
    return dbErrorResponse(error, "Không thể tải tổng quan quản trị.");
  }
}
