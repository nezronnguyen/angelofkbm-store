import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { adminProductSchema } from "@/lib/validation";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Vui lòng đăng nhập." : "Không có quyền quản trị." },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    const raw = await parseJsonBody(request);
    if (!raw.ok || typeof raw.data !== "object" || raw.data === null) {
      return NextResponse.json({ error: "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
    }
    const body = raw.data as Record<string, unknown>;

    if (
      Object.keys(body).length === 1 &&
      typeof body.status === "string" &&
      ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(body.status)
    ) {
      const product = await prisma.product.update({
        where: { id },
        data: { status: body.status as "DRAFT" | "PUBLISHED" | "ARCHIVED" },
      });
      return NextResponse.json({ product });
    }

    const parsed = adminProductSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu cập nhật không hợp lệ." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const {
      publishToDiscord: _ignorePublish,
      discordRoomKey: _ignoreRoom,
      ...restFields
    } = d;
    void _ignorePublish;
    void _ignoreRoom;
    const updateData: Record<string, unknown> = { ...restFields };

    if (d.priceCents !== undefined || d.compareAtCents !== undefined) {
      const current = await prisma.product.findUnique({ where: { id } });
      if (!current) {
        return NextResponse.json({ error: "Không tìm thấy sản phẩm." }, { status: 404 });
      }
      const price = d.isFree ? 0 : (d.priceCents ?? current.priceCents);
      const compare =
        d.compareAtCents !== undefined ? d.compareAtCents : current.compareAtCents;
      updateData.priceCents = price;
      updateData.isFree = d.isFree ?? price === 0;
      updateData.discountPercent =
        compare && compare > price && price > 0
          ? Math.round(((compare - price) / compare) * 100)
          : 0;
    }

    const product = await prisma.product.update({
      where: { id },
      data: updateData,
      include: { category: { select: { name: true, slug: true } } },
    });

    return NextResponse.json({ product });
  } catch (error) {
    console.error("[PATCH /api/admin/products/[id]]", error);
    return dbErrorResponse(error, "Không thể cập nhật sản phẩm.");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Vui lòng đăng nhập." : "Không có quyền quản trị." },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const { id } = await context.params;
  try {
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch {
    try {
      await prisma.product.update({
        where: { id },
        data: { status: "ARCHIVED" },
      });
      return NextResponse.json({
        archived: true,
        message: "Sản phẩm đã có lịch sử đơn hàng nên được chuyển sang lưu trữ.",
      });
    } catch (err) {
      return dbErrorResponse(err, "Không thể xóa hoặc lưu trữ sản phẩm.");
    }
  }
}
