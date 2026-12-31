import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createOrderSchema } from "@/lib/validation";
import { generateOrderNumber } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { notifyDiscordNewOrder } from "@/lib/discord/client";
import { getPaymentConfiguration } from "@/lib/payments/gateway";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ orders: [], databaseConnected: false });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để xem đơn hàng." },
      { status: 401 }
    );
  }

  try {
    const orders = await prisma.order.findMany({
      where: { userId: user.id },
      include: {
        items: {
          include: {
            product: {
              select: { slug: true, thumbnailUrl: true, marketplace: true },
            },
          },
        },
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ orders, databaseConnected: true });
  } catch (error) {
    console.error("[GET /api/orders]", error);
    return dbErrorResponse(error, "Không thể tải danh sách đơn hàng.");
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`order:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn thao tác đặt hàng quá nhanh. Vui lòng thử lại sau 1 phút." },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cơ sở dữ liệu PostgreSQL chưa được kết nối. Vui lòng cấu hình DATABASE_URL trên Vercel hoặc đặt hàng trực tiếp qua Ticket Discord.",
        code: "DATABASE_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const raw = await parseJsonBody(request);
    if (!raw.ok) {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = createOrderSchema.safeParse(raw.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Thông tin thanh toán chưa đầy đủ hoặc không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const user = await getAuthenticatedUser();
    const productIds = Array.from(
      new Set(parsed.data.items.map((i) => i.productId))
    );
    const productSlugs = Array.from(
      new Set(
        parsed.data.items
          .map((i) => i.slug)
          .filter((s): s is string => Boolean(s))
      )
    );

    // Tra cứu giá chuẩn từ máy chủ (hỗ trợ khớp theo ID hoặc slug)
    const dbProducts = await prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        OR: [
          { id: { in: productIds } },
          ...(productSlugs.length > 0 ? [{ slug: { in: productSlugs } }] : []),
        ],
      },
    });

    const byId = new Map(dbProducts.map((p) => [p.id, p]));
    const bySlug = new Map(dbProducts.map((p) => [p.slug, p]));

    let subtotalCents = 0;
    const normalizedItems: Array<{
      productId: string;
      productName: string;
      unitPriceCents: number;
      quantity: number;
    }> = [];

    for (const item of parsed.data.items) {
      const prod =
        byId.get(item.productId) ||
        (item.slug ? bySlug.get(item.slug) : undefined);
      if (!prod) {
        return NextResponse.json(
          {
            error:
              "Một hoặc nhiều sản phẩm trong giỏ hàng hiện không còn khả dụng. Vui lòng làm mới giỏ hàng.",
          },
          { status: 400 }
        );
      }
      const unitPrice = prod.isFree ? 0 : prod.priceCents;
      subtotalCents += unitPrice * item.quantity;
      normalizedItems.push({
        productId: prod.id,
        productName: prod.name,
        unitPriceCents: unitPrice,
        quantity: item.quantity,
      });
    }

    // Xác thực mã giảm giá phía máy chủ
    let discountCents = 0;
    let appliedDiscountCode: string | null = null;
    let appliedDiscountMaxUses: number | null = null;
    if (parsed.data.discountCode?.trim()) {
      const code = parsed.data.discountCode.trim().toUpperCase();
      const disc = await prisma.discount.findUnique({ where: { code } });
      const now = new Date();
      if (
        disc &&
        disc.active &&
        (!disc.startsAt || now >= disc.startsAt) &&
        (!disc.expiresAt || now <= disc.expiresAt) &&
        (disc.maxUses === null || disc.usedCount < disc.maxUses) &&
        subtotalCents >= disc.minOrderCents
      ) {
        discountCents =
          disc.type === "PERCENTAGE"
            ? Math.min(
                subtotalCents,
                Math.round((subtotalCents * disc.value) / 100)
              )
            : Math.min(subtotalCents, disc.value);
        appliedDiscountCode = disc.code;
        appliedDiscountMaxUses = disc.maxUses;
      } else {
        return NextResponse.json(
          {
            error: `Mã giảm giá "${code}" không hợp lệ hoặc không đủ điều kiện áp dụng.`,
          },
          { status: 400 }
        );
      }
    }

    const totalCents = Math.max(0, subtotalCents - discountCents);
    const isTrulyFree = totalCents === 0;

    const paymentCfg = getPaymentConfiguration();
    if (
      !isTrulyFree &&
      parsed.data.paymentMethod === "PAYMENT_GATEWAY" &&
      !paymentCfg.gatewayConfigured
    ) {
      return NextResponse.json(
        {
          error:
            "Cổng thanh toán thẻ tự động chưa được cấu hình. Vui lòng chọn Chuyển Khoản Ngân Hàng hoặc Ticket Discord.",
        },
        { status: 400 }
      );
    }

    const effectiveMethod = isTrulyFree
      ? "FREE"
      : parsed.data.paymentMethod === "FREE"
        ? "MANUAL_BANK_TRANSFER"
        : parsed.data.paymentMethod;

    const orderNumber = generateOrderNumber();

    const createdOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: user?.id ?? null,
          customerName: parsed.data.customerName,
          customerEmail: parsed.data.customerEmail.toLowerCase(),
          discordUsername:
            parsed.data.discordUsername?.trim() || user?.discordUsername || null,
          status: isTrulyFree ? "COMPLETED" : "PENDING",
          deliveryStatus: isTrulyFree ? "DELIVERED" : "PENDING",
          paymentMethod: effectiveMethod,
          subtotalCents,
          discountCents,
          totalCents,
          discountCode: appliedDiscountCode,
          notes: parsed.data.notes || null,
          items: {
            create: normalizedItems,
          },
          payment: {
            create: {
              provider: isTrulyFree
                ? "free_claim"
                : effectiveMethod === "MANUAL_BANK_TRANSFER"
                  ? "manual_bank_transfer"
                  : effectiveMethod === "DISCORD_TICKET"
                    ? "discord_ticket"
                    : paymentCfg.providerName,
              amountCents: totalCents,
              currency: "USD",
              status: isTrulyFree ? "PAID" : "PENDING",
              transferReference: parsed.data.transferReference || null,
              verifiedAt: isTrulyFree ? new Date() : null,
            },
          },
        },
        include: {
          items: true,
          payment: true,
        },
      });

      if (appliedDiscountCode) {
        const redeemed = await tx.discount.updateMany({
          where: {
            code: appliedDiscountCode,
            active: true,
            ...(appliedDiscountMaxUses !== null
              ? { usedCount: { lt: appliedDiscountMaxUses } }
              : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (redeemed.count === 0) {
          throw new Error("DISCOUNT_EXHAUSTED");
        }
      }

      if (isTrulyFree && user) {
        for (const item of normalizedItems) {
          await tx.download.upsert({
            where: {
              userId_productId_orderId: {
                userId: user.id,
                productId: item.productId,
                orderId: order.id,
              },
            },
            update: {},
            create: {
              userId: user.id,
              productId: item.productId,
              orderId: order.id,
            },
          });
        }
      }

      return order;
    });

    await notifyDiscordNewOrder({
      orderNumber: createdOrder.orderNumber,
      customerName: createdOrder.customerName,
      customerEmail: createdOrder.customerEmail,
      discordUsername: createdOrder.discordUsername,
      totalCents: createdOrder.totalCents,
      paymentMethod: createdOrder.paymentMethod,
      itemNames: createdOrder.items.map(
        (i) => `${i.productName} x${i.quantity}`
      ),
    });

    return NextResponse.json({ order: createdOrder }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "DISCOUNT_EXHAUSTED") {
      return NextResponse.json(
        { error: "Mã giảm giá này vừa hết lượt sử dụng." },
        { status: 409 }
      );
    }
    console.error("[POST /api/orders]", error);
    return dbErrorResponse(error, "Không thể tạo đơn hàng lúc này.");
  }
}
