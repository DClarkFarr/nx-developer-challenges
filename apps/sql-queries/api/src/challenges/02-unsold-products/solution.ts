import { orderItems, products, variants } from '@dc/db-core';
import { eq, notExists, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { UnsoldProduct } from './challenge';

export async function unsoldProductsRaw(): Promise<UnsoldProduct[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT p.id AS id, p.name AS name
       FROM products p
      WHERE NOT EXISTS (
        SELECT 1 FROM variants v JOIN order_items oi ON oi.variant_id = v.id WHERE v.product_id = p.id
      )
      ORDER BY p.id`,
  );
  return rows as UnsoldProduct[];
}

export async function unsoldProductsDrizzle(): Promise<UnsoldProduct[]> {
  return db
    .select({ id: products.id, name: products.name })
    .from(products)
    .where(
      notExists(
        db
          .select({ one: sql`1` })
          .from(variants)
          .innerJoin(orderItems, eq(orderItems.variantId, variants.id))
          .where(eq(variants.productId, products.id)),
      ),
    )
    .orderBy(products.id);
}
