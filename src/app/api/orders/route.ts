import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createOrderSchema } from "@/lib/validation";
import { generateOrderNumber } from "@/lib/utils";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { notifyDiscordNewOrder } from "@/lib/discord/client";
import { getPaymentConfiguration } from "@/lib/payments/gateway";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ orders: [], databaseConnected: false });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`order:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many checkout requests. Please try again in a minute." },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "PostgreSQL database is not connected yet. Configure DATABASE_URL and run Prisma migrations to create real persistent orders.",
        code: "DATABASE_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout payload." },
        { status: 400 }
      );
    }

    const user = await getAuthenticatedUser();
    const productIds = Array.from(
      new Set(parsed.data.items.map((i) => i.productId))
    );

    // Server-side authoritative pricing lookup
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds }, status: "PUBLISHED" },
    });

    if (dbProducts.length !== productIds.length) {
      return NextResponse.json(
        { error: "One or more products in your cart are no longer available." },
        { status: 400 }
      );
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    let subtotalCents = 0;
    const normalizedItems = parsed.data.items.map((item) => {
      const prod = productMap.get(item.productId)!;
      const unitPrice = prod.isFree ? 0 : prod.priceCents;
      subtotalCents += unitPrice * item.quantity;
      return {
        productId: prod.id,
        productName: prod.name,
        unitPriceCents: unitPrice,
        quantity: item.quantity,
      };
    });

    // Server-side discount verification
    let discountCents = 0;
    let appliedDiscountCode: string | null = null;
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
      } else {
        return NextResponse.json(
          { error: `Promo code "${code}" is invalid or ineligible for this order.` },
          { status: 400 }
        );
      }
    }

    const totalCents = Math.max(0, subtotalCents - discountCents);
    const isTrulyFree = totalCents === 0;

    // Never allow fake gateway confirmation if gateway credentials are not configured
    const paymentCfg = getPaymentConfiguration();
    if (
      !isTrulyFree &&
      parsed.data.paymentMethod === "PAYMENT_GATEWAY" &&
      !paymentCfg.gatewayConfigured
    ) {
      return NextResponse.json(
        {
          error:
            "Automated payment gateway credentials are not yet configured. Please choose Manual Bank Transfer or Discord Ticket Checkout.",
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
              // Strictly PENDING for paid orders — never auto-confirmed without verified payment!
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
        await tx.discount.update({
          where: { code: appliedDiscountCode },
          data: { usedCount: { increment: 1 } },
        });
      }

      // Free items immediately unlock downloads for signed-in users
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

    // Fire asynchronous Discord Webhook notification (best-effort, server-side)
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
    console.error("[POST /api/orders]", error);
    return NextResponse.json(
      { error: "Unable to create order right now." },
      { status: 500 }
    );
  }
}
