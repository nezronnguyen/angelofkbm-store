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

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: order.payment!.id },
        data: {
          status: parsed.data.status,
          providerRef: parsed.data.providerRef,
          verifiedAt: parsed.data.status === "PAID" ? new Date() : undefined,
        },
      });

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

      if (parsed.data.status === "PAID" && order.userId) {
        for (const item of order.items) {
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
          await tx.product.update({
            where: { id: item.productId },
            data: { salesCount: { increment: item.quantity } },
          });
        }
      }
    });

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
