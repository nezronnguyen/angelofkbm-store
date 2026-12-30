import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database not configured." },
      { status: 503 }
    );
  }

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
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const isAdmin = user?.role === "ADMIN";
  const isOwner = Boolean(user && order.userId && order.userId === user.id);
  const matchesEmail = Boolean(
    emailParam && emailParam === order.customerEmail.toLowerCase()
  );

  if (!isAdmin && !isOwner && !matchesEmail) {
    return NextResponse.json(
      { error: "Sign in or provide matching order email to view this order." },
      { status: 403 }
    );
  }

  return NextResponse.json({ order });
}
