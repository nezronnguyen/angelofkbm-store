import { PrismaClient, Product, ProductCategory } from '@prisma/client';
import { nextSequence } from '../../database/prisma';
import { ensureProductCategories } from '../../services/settingsService';
import { LicenseType, LICENSE_TYPES } from '../../config/constants';
import { slugify } from '../../utils/format';

export type ProductWithCategory = Product & { category: ProductCategory };

export interface CreateProductInput {
  name: string;
  description: string;
  price: number;
  categorySlug: string;
  licenseType: LicenseType;
  stockQuantity: number; // -1 = unlimited
  imageUrl?: string | null;
  isAvailable?: boolean;
  deliveryMethod?: string;
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  price?: number;
  categorySlug?: string;
  licenseType?: LicenseType;
  stockQuantity?: number;
  imageUrl?: string | null;
  isAvailable?: boolean;
  deliveryMethod?: string;
}

export async function listProductCategories(prisma: PrismaClient, onlyEnabled = true): Promise<ProductCategory[]> {
  await ensureProductCategories(prisma);
  return prisma.productCategory.findMany({
    where: onlyEnabled ? { enabled: true } : {},
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
}

export async function createProductCategory(
  prisma: PrismaClient,
  name: string,
  description?: string,
): Promise<ProductCategory> {
  const slug = slugify(name);
  if (!slug) throw new Error('Tên danh mục không hợp lệ.');

  const existing = await prisma.productCategory.findUnique({ where: { slug } });
  if (existing) {
    throw new Error(`Danh mục "${name}" (\`${slug}\`) đã tồn tại.`);
  }

  const maxOrder = await prisma.productCategory.aggregate({ _max: { sortOrder: true } });
  return prisma.productCategory.create({
    data: {
      slug,
      name: name.trim(),
      description: description?.trim() || null,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      enabled: true,
    },
  });
}

export async function toggleProductCategory(
  prisma: PrismaClient,
  slugOrName: string,
  enabled: boolean,
): Promise<ProductCategory> {
  const cat = await prisma.productCategory.findFirst({
    where: {
      OR: [{ slug: slugOrName }, { slug: slugify(slugOrName) }, { name: slugOrName }],
    },
  });
  if (!cat) throw new Error(`Không tìm thấy danh mục "${slugOrName}".`);

  return prisma.productCategory.update({
    where: { id: cat.id },
    data: { enabled },
  });
}

export async function createProduct(prisma: PrismaClient, input: CreateProductInput): Promise<ProductWithCategory> {
  await ensureProductCategories(prisma);

  if (input.price < 0 || !Number.isInteger(input.price)) {
    throw new Error('Giá sản phẩm phải là số nguyên không âm (VNĐ).');
  }
  if (!LICENSE_TYPES.includes(input.licenseType)) {
    throw new Error(`Loại license không hợp lệ. Hỗ trợ: ${LICENSE_TYPES.join(', ')}`);
  }

  const category = await prisma.productCategory.findFirst({
    where: {
      OR: [{ slug: input.categorySlug }, { slug: slugify(input.categorySlug) }, { name: input.categorySlug }],
    },
  });
  if (!category) {
    throw new Error(`Không tìm thấy danh mục sản phẩm "${input.categorySlug}".`);
  }

  return prisma.$transaction(async (tx) => {
    const seq = await nextSequence(tx, 'PRODUCT');
    const productCode = `PROD-${String(seq).padStart(4, '0')}`;

    return tx.product.create({
      data: {
        productCode,
        name: input.name.trim(),
        description: input.description.trim(),
        price: input.price,
        categoryId: category.id,
        licenseType: input.licenseType,
        stockQuantity: input.stockQuantity,
        imageUrl: input.imageUrl?.trim() || null,
        isAvailable: input.isAvailable ?? true,
        deliveryMethod: input.deliveryMethod?.trim() || 'Manual Staff Delivery',
      },
      include: { category: true },
    });
  });
}

export async function findProductByIdentifier(
  prisma: PrismaClient,
  identifier: string,
): Promise<ProductWithCategory | null> {
  const cleaned = identifier.trim();
  const numericId = /^\d+$/.test(cleaned) ? Number(cleaned) : null;

  return prisma.product.findFirst({
    where: {
      OR: [
        { productCode: cleaned.toUpperCase() },
        ...(numericId ? [{ id: numericId }] : []),
        { name: cleaned },
      ],
    },
    include: { category: true },
  });
}

export async function editProduct(
  prisma: PrismaClient,
  identifier: string,
  updates: UpdateProductInput,
): Promise<ProductWithCategory> {
  const product = await findProductByIdentifier(prisma, identifier);
  if (!product) throw new Error(`Không tìm thấy sản phẩm "${identifier}".`);

  let categoryId = product.categoryId;
  if (updates.categorySlug) {
    const cat = await prisma.productCategory.findFirst({
      where: {
        OR: [{ slug: updates.categorySlug }, { slug: slugify(updates.categorySlug) }, { name: updates.categorySlug }],
      },
    });
    if (!cat) throw new Error(`Không tìm thấy danh mục "${updates.categorySlug}".`);
    categoryId = cat.id;
  }

  if (updates.price !== undefined && (updates.price < 0 || !Number.isInteger(updates.price))) {
    throw new Error('Giá sản phẩm phải là số nguyên không âm (VNĐ).');
  }

  return prisma.product.update({
    where: { id: product.id },
    data: {
      ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
      ...(updates.description !== undefined ? { description: updates.description.trim() } : {}),
      ...(updates.price !== undefined ? { price: updates.price } : {}),
      categoryId,
      ...(updates.licenseType !== undefined ? { licenseType: updates.licenseType } : {}),
      ...(updates.stockQuantity !== undefined ? { stockQuantity: updates.stockQuantity } : {}),
      ...(updates.imageUrl !== undefined ? { imageUrl: updates.imageUrl?.trim() || null } : {}),
      ...(updates.isAvailable !== undefined ? { isAvailable: updates.isAvailable } : {}),
      ...(updates.deliveryMethod !== undefined ? { deliveryMethod: updates.deliveryMethod.trim() } : {}),
    },
    include: { category: true },
  });
}

export async function updateProductStock(
  prisma: PrismaClient,
  identifier: string,
  mode: 'set' | 'add' | 'subtract',
  quantity: number,
): Promise<ProductWithCategory> {
  const product = await findProductByIdentifier(prisma, identifier);
  if (!product) throw new Error(`Không tìm thấy sản phẩm "${identifier}".`);

  let nextStock = product.stockQuantity;
  if (mode === 'set') {
    if (quantity < -1) throw new Error('Số lượng tồn kho phải >= -1 (-1 = Không giới hạn).');
    nextStock = quantity;
  } else if (mode === 'add') {
    if (quantity <= 0) throw new Error('Số lượng cộng thêm phải > 0.');
    nextStock = product.stockQuantity < 0 ? quantity : product.stockQuantity + quantity;
  } else if (mode === 'subtract') {
    if (quantity <= 0) throw new Error('Số lượng trừ đi phải > 0.');
    if (product.stockQuantity < 0) {
      throw new Error('Sản phẩm đang ở chế độ tồn kho không giới hạn (-1). Dùng chế độ "set" trước.');
    }
    nextStock = Math.max(0, product.stockQuantity - quantity);
  }

  return prisma.product.update({
    where: { id: product.id },
    data: { stockQuantity: nextStock },
    include: { category: true },
  });
}

export async function removeOrDisableProduct(
  prisma: PrismaClient,
  identifier: string,
  hardDelete = false,
): Promise<{ product: ProductWithCategory; deleted: boolean }> {
  const product = await findProductByIdentifier(prisma, identifier);
  if (!product) throw new Error(`Không tìm thấy sản phẩm "${identifier}".`);

  if (hardDelete) {
    const orderCount = await prisma.order.count({ where: { productId: product.id } });
    if (orderCount > 0) {
      // Preserve referential integrity for historical orders — disable instead of crashing
      const disabled = await prisma.product.update({
        where: { id: product.id },
        data: { isAvailable: false, stockQuantity: 0 },
        include: { category: true },
      });
      return { product: disabled, deleted: false };
    }
    await prisma.product.delete({ where: { id: product.id } });
    return { product, deleted: true };
  }

  const disabled = await prisma.product.update({
    where: { id: product.id },
    data: { isAvailable: false },
    include: { category: true },
  });
  return { product: disabled, deleted: false };
}

export async function listProducts(
  prisma: PrismaClient,
  options: { categorySlug?: string; onlyAvailable?: boolean } = {},
): Promise<ProductWithCategory[]> {
  await ensureProductCategories(prisma);

  let categoryId: number | undefined;
  if (options.categorySlug) {
    const cat = await prisma.productCategory.findFirst({
      where: {
        OR: [
          { slug: options.categorySlug },
          { slug: slugify(options.categorySlug) },
          { name: options.categorySlug },
        ],
      },
    });
    if (!cat) return [];
    categoryId = cat.id;
  }

  return prisma.product.findMany({
    where: {
      ...(categoryId ? { categoryId } : {}),
      ...(options.onlyAvailable ? { isAvailable: true, category: { enabled: true } } : {}),
    },
    include: { category: true },
    orderBy: [{ category: { sortOrder: 'asc' } }, { createdAt: 'desc' }],
  });
}

export function formatStockLabel(stockQuantity: number): string {
  if (stockQuantity < 0) return '∞ Không giới hạn';
  if (stockQuantity === 0) return '❌ Hết hàng (0)';
  return `📦 ${stockQuantity} sản phẩm`;
}
