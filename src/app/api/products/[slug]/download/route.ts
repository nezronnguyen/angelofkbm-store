import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function isSafeHttpUrl(raw?: string | null): raw is string {
  if (!raw?.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Public tracked download redirect for FREE products with an admin-supplied download link.
 * - Increments `downloadCount` in PostgreSQL on every click (from Website OR Discord).
 * - Never exposes paid product `fileKey` values.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const origin = new URL(request.url).origin;
  const productPageUrl = `${origin}/product/${encodeURIComponent(slug)}`;

  if (!isDatabaseConfigured()) {
    return NextResponse.redirect(productPageUrl, 302);
  }

  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        status: true,
        isFree: true,
        priceCents: true,
        fileKey: true,
      },
    });

    if (
      !product ||
      product.status !== "PUBLISHED" ||
      (!product.isFree && product.priceCents > 0) ||
      !isSafeHttpUrl(product.fileKey)
    ) {
      return NextResponse.redirect(productPageUrl, 302);
    }

    // Increment real download count non-blockingly / atomically
    await prisma.product
      .update({
        where: { id: product.id },
        data: { downloadCount: { increment: 1 } },
      })
      .catch(() => null);

    const res = NextResponse.redirect(product.fileKey.trim(), 302);
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  } catch (err) {
    console.error("[GET /api/products/[slug]/download]", err);
    return NextResponse.redirect(productPageUrl, 302);
  }
}
