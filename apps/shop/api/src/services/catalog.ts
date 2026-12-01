import { categories, products, variants } from '@dc/db-core';
import { and, asc, eq, gt, like, sql } from 'drizzle-orm';
import { db } from '../db';
import { HttpError } from '../errors';

export const listCategories = () =>
  db.select({ id: categories.id, name: categories.name, parentId: categories.parentId }).from(categories).orderBy(asc(categories.id));

export type ProductSummary = { id: number; name: string; categoryId: number; minPriceCents: number; inStock: number };

/** Keyset pagination over active products that have at least one variant. */
export async function listProducts(args: { limit?: number; cursor?: number | null; categoryId?: number; q?: string }) {
  const limit = Math.min(Math.max(args.limit ?? 12, 1), 60);
  const conds = [eq(products.status, 'active'), gt(products.id, args.cursor ?? 0)];
  if (args.categoryId !== undefined) conds.push(eq(products.categoryId, args.categoryId));
  if (args.q) conds.push(like(products.name, `%${args.q}%`));

  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      categoryId: products.categoryId,
      minPriceCents: sql<number>`MIN(${variants.priceCents})`.mapWith(Number),
      inStock: sql<number>`COALESCE(SUM(${variants.stock}), 0)`.mapWith(Number),
    })
    .from(products)
    .innerJoin(variants, eq(variants.productId, products.id))
    .where(and(...conds))
    .groupBy(products.id, products.name, products.categoryId)
    .orderBy(asc(products.id))
    .limit(limit + 1);

  const items: ProductSummary[] = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
}

export async function getProduct(id: number) {
  const [product] = await db.select().from(products).where(and(eq(products.id, id), eq(products.status, 'active')));
  if (!product) throw new HttpError(404, 'not_found', 'Product not found');
  const vs = await db
    .select({ id: variants.id, sku: variants.sku, name: variants.name, priceCents: variants.priceCents, stock: variants.stock })
    .from(variants)
    .where(eq(variants.productId, id))
    .orderBy(asc(variants.id));
  return { id: product.id, name: product.name, description: product.description, categoryId: product.categoryId, variants: vs };
}
