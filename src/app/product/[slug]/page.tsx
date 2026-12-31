import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getProductBySlug,
  getRelatedProducts,
} from "@/lib/data/marketplace";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { formatPrice } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return { title: "Không Tìm Thấy Sản Phẩm" };
  }

  return {
    title: `${product.name} (${formatPrice(product.priceCents, product.isFree)})`,
    description: product.shortDescription,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: `${product.name} — ANGELOFBKM STUDIO`,
      description: product.shortDescription,
      images: [{ url: product.thumbnailUrl, width: 1200, height: 675 }],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product, 4);
  return <ProductDetailClient product={product} related={related} />;
}
