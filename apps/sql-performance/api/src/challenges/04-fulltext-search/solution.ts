import { products } from '@dc/db-core';
import { sql } from 'drizzle-orm';
import type { Ctx } from '../../perf';
import type { ProductHit } from './challenge';

export const indexes: string[] = ['CREATE FULLTEXT INDEX ft_products_name ON products (name)'];

/** "Alpine Beanie" → "+Alpine +Beanie": every word is required */
const booleanQuery = (term: string) =>
  term.split(/\s+/).filter(Boolean).map((w) => `+${w.replace(/[^\p{L}\p{N}_]/gu, '')}`).join(' ');

export async function searchProductsRaw(ctx: Ctx, term: string): Promise<ProductHit[]> {
  return ctx.query<ProductHit>(
    `SELECT id, name FROM products WHERE MATCH(name) AGAINST (? IN BOOLEAN MODE) ORDER BY id`,
    [booleanQuery(term)],
  );
}

export async function searchProductsDrizzle(ctx: Ctx, term: string): Promise<ProductHit[]> {
  return ctx.db
    .select({ id: products.id, name: products.name })
    .from(products)
    .where(sql`MATCH(${products.name}) AGAINST (${booleanQuery(term)} IN BOOLEAN MODE)`)
    .orderBy(products.id);
}
