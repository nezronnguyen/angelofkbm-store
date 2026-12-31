import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import {
  assignDiscordCustomerRole,
  notifyDiscordDelivery,
  notifyDiscordPaymentVerified,
} from "@/lib/discord/client";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const updateOrderSchema = z.object({
  status: z
    .enum(["PENDING", "PROCESSING", "COMPLETED", "CANCELLED", "REFUNDED"])
    .optional(),
  paymentStatus: z.enum(["PENDING", "PAID", "FAILED", "REFUNDED"]).optional(),
  deliveryStatus: z.enum(["PENDING", "IN_PROGRESS", "DELIVERED"]).optional(),
  deliveryNotes: z.string().trim().max(1000).optional(),
  transferReference: z.string().trim().max(120).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminUser();
  if (!authResult.ok || !authResult.user) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const parsed = updateOrderSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Cập nhật đơn hàng không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true, payment: true, user: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy đơn hàng." }, { status: 404 });
    }

    const transitioningToPaid =
      parsed.data.paymentStatus === "PAID" &&
      existing.payment?.status !== "PAID";

    const transitioningToDelivered =
      parsed.data.deliveryStatus === "DELIVERED" &&
      existing.deliveryStatus !== "DELIVERED";

    const updated = await prisma.$transaction(async (tx) => {
      if (existing.payment && (parsed.data.paymentStatus || parsed.data.transferReference)) {
        await tx.payment.update({
          where: { id: existing.payment.id },
          data: {
            ...(parsed.data.paymentStatus ? { status: parsed.data.paymentStatus } : {}),
            ...(parsed.data.transferReference !== undefined
              ? { transferReference: parsed.data.transferReference }
              : {}),
            ...(transitioningToPaid
              ? { verifiedById: authResult.user!.id, verifiedAt: new Date() }
              : {}),
          },
        });
      }

      const order = await tx.order.update({
        where: { id },
        data: {
          ...(parsed.data.status
            ? { status: parsed.data.status }
            : transitioningToPaid
              ? { status: "COMPLETED" }
              : {}),
          ...(parsed.data.deliveryStatus
            ? { deliveryStatus: parsed.data.deliveryStatus }
            : {}),
          ...(parsed.data.deliveryNotes !== undefined
            ? { deliveryNotes: parsed.data.deliveryNotes }
            : {}),
        },
        include: { items: true, payment: true },
      });

      if (transitioningToPaid) {
        for (const item of existing.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { salesCount: { increment: item.quantity } },
          });
          if (existing.userId) {
            await tx.download.upsert({
              where: {
                userId_productId_orderId: {
                  userId: existing.userId,
                  productId: item.productId,
                  orderId: existing.id,
                },
              },
              update: {},
              create: {
                userId: existing.userId,
                productId: item.productId,
                orderId: existing.id,
              },
            });
          }
        }
      }

      return order;
    });

    if (transitioningToPaid) {
      await notifyDiscordPaymentVerified({
        orderNumber: existing.orderNumber,
        customerName: existing.customerName,
        discordUsername: existing.discordUsername,
        totalCents: existing.totalCents,
        provider: existing.payment?.provider || "admin_verified",
      });

      if (existing.user?.discordId) {
        await assignDiscordCustomerRole(existing.user.discordId);
      }
    }

    if (transitioningToDelivered) {
      await notifyDiscordDelivery({
        orderNumber: existing.orderNumber,
        customerName: existing.customerName,
        discordUsername: existing.discordUsername,
        deliveryNotes: parsed.data.deliveryNotes || updated.deliveryNotes,
      });
    }

    return NextResponse.json({ order: updated });
  } catch (error) {
    console.error("[PATCH /api/admin/orders/[id]]", error);
    return dbErrorResponse(error, "Không thể cập nhật trạng thái đơn hàng.");
  }
}
