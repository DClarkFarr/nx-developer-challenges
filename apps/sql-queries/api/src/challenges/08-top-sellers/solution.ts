import { orderItems, orders, products, variants } from '@dc/db-core';
import { and, eq, lte, ne, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { TopSeller } from './challenge';

export async function topSellersRaw(): Promise<TopSeller[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT category_id AS categoryId, sku, units_sold AS unitsSold, place
       FROM (
         SELECT p.category_id, v.sku,
                CAST(SUM(oi.quantity) AS SIGNED) AS units_sold,
                ROW_NUMBER() OVER (PARTITION BY p.category_id ORDER BY SUM(oi.quantity) DESC, v.sku ASC) AS place
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
           JOIN variants v ON v.id = oi.variant_id
           JOIN products p ON p.id = v.product_id
          GROUP BY p.category_id, v.id, v.sku
       ) t
      WHERE place <= 2
      ORDER BY category_id, place`,
  );
  return rows.map((r) => ({
    categoryId: Number(r['categoryId']), sku: String(r['sku']), unitsSold: Number(r['unitsSold']), place: Number(r['place']),
  }));
}

export async function topSellersDrizzle(): Promise<TopSeller[]> {
  const ranked = db
    .select({
      categoryId: products.categoryId,
      sku: variants.sku,
      unitsSold: sql<number>`CAST(SUM(${orderItems.quantity}) AS SIGNED)`.as('units_sold'),
      place: sql<number>`ROW_NUMBER() OVER (PARTITION BY ${products.categoryId} ORDER BY SUM(${orderItems.quantity}) DESC, ${variants.sku} ASC)`.as('place'),
    })
    .from(orderItems)
    .innerJoin(orders, and(eq(orders.id, orderItems.orderId), ne(orders.status, 'cancelled')))
    .innerJoin(variants, eq(variants.id, orderItems.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .groupBy(products.categoryId, variants.id, variants.sku)
    .as('ranked');
  const rows = await db.select().from(ranked).where(lte(ranked.place, 2)).orderBy(ranked.categoryId, ranked.place);
  return rows.map((r) => ({
    categoryId: Number(r.categoryId), sku: r.sku, unitsSold: Number(r.unitsSold), place: Number(r.place),
  }));
}
