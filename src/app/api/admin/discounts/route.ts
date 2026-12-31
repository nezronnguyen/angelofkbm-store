import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { adminDiscountSchema } from "@/lib/validation";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const toggleSchema = z.object({
  id: z.string().min(1),
  active: z.boolean(),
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
    const discounts = await prisma.discount.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ discounts });
  } catch (error) {
    return dbErrorResponse(error, "Không thể tải danh sách mã giảm giá.");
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
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const parsed = adminDiscountSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Thông tin mã giảm giá không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const discount = await prisma.discount.create({
      data: {
        code: parsed.data.code,
        description: parsed.data.description || null,
        type: parsed.data.type,
        value: parsed.data.value,
        minOrderCents: parsed.data.minOrderCents,
        maxUses: parsed.data.maxUses ?? null,
        active: parsed.data.active,
      },
    });
    return NextResponse.json({ discount }, { status: 201 });
  } catch (error) {
    return dbErrorResponse(error, "Mã giảm giá này đã tồn tại.");
  }
}

export async function PATCH(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const parsed = toggleSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  try {
    const discount = await prisma.discount.update({
      where: { id: parsed.data.id },
      data: { active: parsed.data.active },
    });
    return NextResponse.json({ discount });
  } catch (error) {
    return dbErrorResponse(error, "Không thể cập nhật mã giảm giá.");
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
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Thiếu mã giảm giá." }, { status: 400 });

  try {
    await prisma.discount.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return dbErrorResponse(error, "Không thể xóa mã giảm giá.");
  }
}
