import type { Metadata } from "next";
import { prisma, checkDatabaseConnection } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { getProducts } from "@/lib/data/marketplace";
import { UserDashboardClient } from "@/components/dashboard/UserDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tài Khoản & Đơn Hàng",
  description:
    "Quản lý hồ sơ ANGELOFBKM STUDIO, đơn hàng, tải xuống sản phẩm, danh sách yêu thích, kết nối Discord và yêu cầu hỗ trợ.",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const [dbReady, user, allProducts] = await Promise.all([
    checkDatabaseConnection(),
    getAuthenticatedUser(),
    getProducts({ sort: "newest" }),
  ]);

  if (!user || !dbReady) {
    return (
      <UserDashboardClient
        user={null}
        orders={[]}
        downloads={[]}
        tickets={[]}
        allProducts={allProducts}
        initialTab={tab}
      />
    );
  }

  try {
    const [orders, downloads, tickets] = await Promise.all([
      prisma.order.findMany({
        where: { userId: user.id },
        include: { items: true, payment: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.download.findMany({
        where: { userId: user.id },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              version: true,
              fileSizeLabel: true,
              thumbnailUrl: true,
            },
          },
          order: {
            select: {
              orderNumber: true,
              payment: { select: { status: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.supportTicket.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return (
      <UserDashboardClient
        user={{
          ...user,
          createdAt: user.createdAt.toISOString(),
        }}
        orders={orders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          status: o.status,
          deliveryStatus: o.deliveryStatus,
          paymentMethod: o.paymentMethod,
          totalCents: o.totalCents,
          createdAt: o.createdAt.toISOString(),
          payment: o.payment
            ? {
                status: o.payment.status,
                transferReference: o.payment.transferReference,
              }
            : null,
          items: o.items.map((i) => ({
            id: i.id,
            productName: i.productName,
            quantity: i.quantity,
            unitPriceCents: i.unitPriceCents,
          })),
        }))}
        downloads={downloads.map((d) => ({
          id: d.id,
          downloadCount: d.downloadCount,
          maxDownloads: d.maxDownloads,
          lastDownloadedAt: d.lastDownloadedAt?.toISOString() ?? null,
          product: d.product,
          order: d.order,
        }))}
        tickets={tickets.map((t) => ({
          id: t.id,
          ticketNumber: t.ticketNumber,
          subject: t.subject,
          category: t.category,
          status: t.status,
          priority: t.priority,
          adminReply: t.adminReply,
          createdAt: t.createdAt.toISOString(),
        }))}
        allProducts={allProducts}
        initialTab={tab}
      />
    );
  } catch (err) {
    console.error("[DashboardPage] Failed to query user dashboard data:", err);
    return (
      <UserDashboardClient
        user={{
          ...user,
          createdAt: user.createdAt.toISOString(),
        }}
        orders={[]}
        downloads={[]}
        tickets={[]}
        allProducts={allProducts}
        initialTab={tab}
      />
    );
  }
}
