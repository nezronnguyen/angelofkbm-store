import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { SEED_DISCOUNTS } from "@/lib/catalog-seed";
import { parseJsonBody } from "@/lib/api-utils";

const validateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotalCents: z.number().int().min(0),
});

export async function POST(request: Request) {
  try {
    const raw = await parseJsonBody(request);
    if (!raw.ok) {
      return NextResponse.json(
        { error: "Dữ liệu mã giảm giá không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = validateSchema.safeParse(raw.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Vui lòng nhập mã giảm giá hợp lệ." },
        { status: 400 }
      );
    }

    const normalized = parsed.data.code.toUpperCase();
    const subtotalCents = parsed.data.subtotalCents;

    let discount: {
      code: string;
      description: string | null;
      type: "PERCENTAGE" | "FIXED_CENTS";
      value: number;
      minOrderCents: number;
      maxUses: number | null;
      usedCount: number;
      active: boolean;
      startsAt?: Date | null;
      expiresAt?: Date | null;
    } | null = null;

    if (isDatabaseConfigured()) {
      try {
        discount = await prisma.discount.findUnique({
          where: { code: normalized },
        });
      } catch {
        discount = null;
      }
    }

    if (!discount && !isDatabaseConfigured()) {
      const seed = SEED_DISCOUNTS.find((d) => d.code === normalized);
      if (seed) {
        discount = { ...seed, usedCount: 0 };
      }
    }

    if (!discount || !discount.active) {
      return NextResponse.json(
        { error: "Mã giảm giá không tồn tại hoặc đã ngừng hoạt động." },
        { status: 404 }
      );
    }

    const now = new Date();
    if (discount.startsAt && now < discount.startsAt) {
      return NextResponse.json(
        { error: "Mã giảm giá này chưa đến thời gian áp dụng." },
        { status: 400 }
      );
    }
    if (discount.expiresAt && now > discount.expiresAt) {
      return NextResponse.json(
        { error: "Mã giảm giá này đã hết hạn." },
        { status: 400 }
      );
    }
    if (discount.maxUses !== null && discount.usedCount >= discount.maxUses) {
      return NextResponse.json(
        { error: "Mã giảm giá này đã hết lượt sử dụng." },
        { status: 400 }
      );
    }
    if (subtotalCents < discount.minOrderCents) {
      return NextResponse.json(
        {
          error: `Đơn hàng tối thiểu $${(discount.minOrderCents / 100).toFixed(2)} để sử dụng mã ${discount.code}.`,
        },
        { status: 400 }
      );
    }

    const discountCents =
      discount.type === "PERCENTAGE"
        ? Math.min(subtotalCents, Math.round((subtotalCents * discount.value) / 100))
        : Math.min(subtotalCents, discount.value);

    return NextResponse.json({
      valid: true,
      code: discount.code,
      description: discount.description,
      discountCents,
      finalTotalCents: Math.max(0, subtotalCents - discountCents),
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể kiểm tra mã giảm giá lúc này." },
      { status: 500 }
    );
  }
}
