import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { SEED_DISCOUNTS } from "@/lib/catalog-seed";

const validateSchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotalCents: z.number().int().min(0),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid promo code input." }, { status: 400 });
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
        { error: "Discount code is invalid or inactive." },
        { status: 404 }
      );
    }

    const now = new Date();
    if (discount.startsAt && now < discount.startsAt) {
      return NextResponse.json(
        { error: "This discount code is not active yet." },
        { status: 400 }
      );
    }
    if (discount.expiresAt && now > discount.expiresAt) {
      return NextResponse.json(
        { error: "This discount code has expired." },
        { status: 400 }
      );
    }
    if (discount.maxUses !== null && discount.usedCount >= discount.maxUses) {
      return NextResponse.json(
        { error: "This discount code has reached its redemption limit." },
        { status: 400 }
      );
    }
    if (subtotalCents < discount.minOrderCents) {
      return NextResponse.json(
        {
          error: `Minimum order of $${(discount.minOrderCents / 100).toFixed(2)} required for code ${discount.code}.`,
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
      { error: "Unable to validate promo code." },
      { status: 500 }
    );
  }
}
