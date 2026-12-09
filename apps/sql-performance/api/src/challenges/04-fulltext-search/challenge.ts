import { products } from '@dc/db-core';
import { like } from 'drizzle-orm';
import type { Ctx } from '../../perf';

/** TODO: a FULLTEXT index for the search below, e.g. 'CREATE FULLTEXT INDEX ft_… ON products (…)'. Names start with `ft_`. */
export const indexes: string[] = [];

export type ProductHit = { id: number; name: string };

/**
 * Products whose name contains the search term, by id.
 * TODO: this LIKE '%…%' scans the whole table. Rewrite both forms with MATCH … AGAINST (… IN BOOLEAN MODE).
 */
export async function searchProductsRaw(ctx: Ctx, term: string): Promise<ProductHit[]> {
  return ctx.query<ProductHit>(`SELECT id, name FROM products WHERE name LIKE CONCAT('%', ?, '%') ORDER BY id`, [term]);
}

export async function searchProductsDrizzle(ctx: Ctx, term: string): Promise<ProductHit[]> {
  return ctx.db
    .select({ id: products.id, name: products.name })
    .from(products)
    .where(like(products.name, `%${term}%`))
    .orderBy(products.id);
}
