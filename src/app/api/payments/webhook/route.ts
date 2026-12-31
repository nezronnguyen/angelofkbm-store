import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { verifyPaymentWebhookSignature } from "@/lib/payments/gateway";
import {
  assignDiscordCustomerRole,
  notifyDiscordPaymentVerified,
} from "@/lib/discord/client";

const webhookPayloadSchema = z.object({
  orderNumber: z.string().min(4),
  providerRef: z.string().min(2),
  status: z.enum(["PAID", "FAILED", "REFUNDED"]),
  amountCents: z.number().int().min(0),
});

/**
 * Signed Payment Gateway Webhook Endpoint.
 * Strictly validates HMAC signature before updating any payment status.
 */
export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature =
    request.headers.get("x-aobkm-signature") ||
    request.headers.get("x-akbm-signature") ||
    request.headers.get("stripe-signature");

  if (!verifyPaymentWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid or missing webhook signature." },
      { status: 401 }
    );
  }

  try {
    const parsed = webhookPayloadSchema.safeParse(JSON.parse(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Malformed webhook payload." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: parsed.data.orderNumber },
      include: { items: true, payment: true, user: true },
    });

    if (!order || !order.payment) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (
      parsed.data.status === "PAID" &&
      parsed.data.amountCents !== order.totalCents
    ) {
      return NextResponse.json(
        { error: "Verified payment amount does not match order total." },
        { status: 400 }
      );
    }

    // Check duplicate providerRef across other payments before updating
    const existingRef = await prisma.payment.findUnique({
      where: { providerRef: parsed.data.providerRef },
      select: { id: true, status: true },
    });
    if (existingRef && existingRef.id !== order.payment.id) {
      return NextResponse.json(
        { error: "Duplicate payment reference already applied to another order." },
        { status: 409 }
      );
    }

    // Atomic state-transition guard prevents duplicate salesCount increments,
    // repeated Discord notifications, or reverting REFUNDED orders back to COMPLETED.
    const allowedFromStatuses =
      parsed.data.status === "PAID"
        ? (["PENDING"] as const)
        : parsed.data.status === "FAILED"
          ? (["PENDING"] as const)
          : (["PAID", "PENDING"] as const);

    const transitionResult = await prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.updateMany({
        where: {
          id: order.payment!.id,
          status: { in: [...allowedFromStatuses] },
        },
        data: {
          status: parsed.data.status,
          providerRef: parsed.data.providerRef,
          verifiedAt: parsed.data.status === "PAID" ? new Date() : undefined,
        },
      });

      if (updatedPayment.count === 0) {
        return { applied: false as const };
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status:
            parsed.data.status === "PAID"
              ? "COMPLETED"
              : parsed.data.status === "REFUNDED"
                ? "REFUNDED"
                : "CANCELLED",
        },
      });

      if (parsed.data.status === "PAID") {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { salesCount: { increment: item.quantity } },
          });
          if (order.userId) {
            await tx.download.upsert({
              where: {
                userId_productId_orderId: {
                  userId: order.userId,
                  productId: item.productId,
                  orderId: order.id,
                },
              },
              update: {},
              create: {
                userId: order.userId,
                productId: item.productId,
                orderId: order.id,
              },
            });
          }
        }
      }

      return { applied: true as const };
    });

    if (!transitionResult.applied) {
      return NextResponse.json({
        received: true,
        duplicate: true,
        message: "Payment state transition already processed or no longer eligible.",
      });
    }

    if (parsed.data.status === "PAID") {
      await notifyDiscordPaymentVerified({
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        discordUsername: order.discordUsername,
        totalCents: order.totalCents,
        provider: order.payment.provider,
      });

      if (order.user?.discordId) {
        await assignDiscordCustomerRole(order.user.discordId);
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[POST /api/payments/webhook]", error);
    return NextResponse.json(
      { error: "Webhook processing error." },
      { status: 500 }
    );
  }
}
