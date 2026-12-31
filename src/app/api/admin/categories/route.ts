import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Tên danh mục quá ngắn").max(60),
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
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  try {
    const categories = await prisma.category.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: [{ marketplace: "asc" }, { sortOrder: "asc" }],
    });
    return NextResponse.json({ categories });
  } catch (error) {
    return dbErrorResponse(error, "Không thể tải danh sách danh mục.");
  }
}

export async function POST(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu danh mục không hợp lệ." }, { status: 400 });
  }

  const parsed = categorySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Thông tin danh mục chưa hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const slug =
      slugify(`${parsed.data.marketplace}-${parsed.data.name}`) ||
      `cat-${Date.now()}`;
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
  } catch (error) {
    return dbErrorResponse(error, "Không thể tạo danh mục (tên hoặc slug đã tồn tại).");
  }
}

export async function DELETE(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  if (searchParams.get("scope") === "demo") {
    try {
      const demoCats = await prisma.category.findMany({
        where: { id: { startsWith: "cat-" } },
        select: { id: true },
      });
      let deletedCount = 0;
      for (const c of demoCats) {
        try {
          await prisma.category.delete({ where: { id: c.id } });
          deletedCount++;
        } catch {
          // Skip categories still holding products
        }
      }
      return NextResponse.json({ deletedCount });
    } catch (error) {
      return dbErrorResponse(error, "Không thể xóa danh mục mẫu.");
    }
  }

  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Thiếu mã danh mục." }, { status: 400 });

  try {
    await prisma.category.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json(
      { error: "Không thể xóa danh mục đang có sản phẩm bên trong." },
      { status: 409 }
    );
  }
}
