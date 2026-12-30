import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";

const patchUserSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["USER", "MODERATOR", "ADMIN"]).optional(),
  suspended: z.boolean().optional(),
});

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      suspended: true,
      discordId: true,
      discordUsername: true,
      createdAt: true,
      _count: { select: { orders: true, reviews: true, tickets: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok || !authResult.user) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const parsed = patchUserSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user update payload." }, { status: 400 });
  }

  if (parsed.data.userId === authResult.user.id) {
    return NextResponse.json(
      { error: "You cannot modify your own admin role or suspension status." },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: parsed.data.userId },
    data: {
      ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
      ...(parsed.data.suspended !== undefined
        ? { suspended: parsed.data.suspended }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      suspended: true,
      discordUsername: true,
    },
  });

  return NextResponse.json({ user: updated });
}
