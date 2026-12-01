import { products, variants } from '@dc/db-core';
import { and, eq, exists, gte, like, lte, type SQL } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { ProductFilters, ProductHit } from './challenge';

export async function searchProductsRaw(f: ProductFilters): Promise<ProductHit[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (f.q) { where.push('p.name LIKE ?'); params.push(`%${f.q}%`); }
  if (f.categoryId !== undefined) { where.push('p.category_id = ?'); params.push(f.categoryId); }
  if (f.status) { where.push('p.status = ?'); params.push(f.status); }
  if (f.minPriceCents !== undefined || f.maxPriceCents !== undefined) {
    const price: string[] = [];
    if (f.minPriceCents !== undefined) { price.push('v.price_cents >= ?'); params.push(f.minPriceCents); }
    if (f.maxPriceCents !== undefined) { price.push('v.price_cents <= ?'); params.push(f.maxPriceCents); }
    where.push(`EXISTS (SELECT 1 FROM variants v WHERE v.product_id = p.id AND ${price.join(' AND ')})`);
  }
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT p.id AS id, p.name AS name, p.status AS status FROM products p
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY p.id`,
    params,
  );
  return rows as ProductHit[];
}

export async function searchProductsDrizzle(f: ProductFilters): Promise<ProductHit[]> {
  const conds: (SQL | undefined)[] = [];
  if (f.q) conds.push(like(products.name, `%${f.q}%`));
  if (f.categoryId !== undefined) conds.push(eq(products.categoryId, f.categoryId));
  if (f.status) conds.push(eq(products.status, f.status));
  if (f.minPriceCents !== undefined || f.maxPriceCents !== undefined) {
    const price: (SQL | undefined)[] = [eq(variants.productId, products.id)];
    if (f.minPriceCents !== undefined) price.push(gte(variants.priceCents, f.minPriceCents));
    if (f.maxPriceCents !== undefined) price.push(lte(variants.priceCents, f.maxPriceCents));
    conds.push(exists(db.select({ one: variants.id }).from(variants).where(and(...price))));
  }
  return db
    .select({ id: products.id, name: products.name, status: products.status })
    .from(products)
    .where(and(...conds))
    .orderBy(products.id);
}
