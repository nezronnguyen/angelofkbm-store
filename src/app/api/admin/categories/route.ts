import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { slugify } from "@/lib/utils";

const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  marketplace: z.enum([
    "FIVEM",
    "MINECRAFT",
    "ROBLOX",
    "DISCORD_STORE",
    "SERVICES",
    "DIGITAL",
  ]),
  description: z.string().trim().max(240).optional().or(z.literal("")),
  icon: z.string().trim().max(40).optional().or(z.literal("")),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const categories = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: [{ marketplace: "asc" }, { sortOrder: "asc" }],
  });
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const parsed = categorySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category." },
      { status: 400 }
    );
  }

  const slug = slugify(`${parsed.data.marketplace}-${parsed.data.name}`);
  const category = await prisma.category.create({
    data: {
      name: parsed.data.name,
      slug,
      marketplace: parsed.data.marketplace,
      description: parsed.data.description || null,
      icon: parsed.data.icon || "Folder",
      sortOrder: parsed.data.sortOrder,
    },
  });

  return NextResponse.json({ category }, { status: 201 });
}

export async function DELETE(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });

  try {
    await prisma.category.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json(
      { error: "Cannot delete a category that still has products assigned." },
      { status: 409 }
    );
  }
}
