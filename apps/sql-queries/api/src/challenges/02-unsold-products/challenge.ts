import { todo } from '@dc/challenge-kit';
import { db, pool } from '../../db';
import { orderItems, products, variants } from '@dc/db-core';
import { eq, notExists, sql } from 'drizzle-orm';

export type UnsoldProduct = { id: number; name: string };

export async function unsoldProductsRaw(): Promise<UnsoldProduct[]> {
  const [rows] = await pool.query(`
    SELECT
      p.id,
      p.name
    FROM 
      products p
    WHERE 
      NOT EXISTS (
        SELECT 
          v.product_id
        FROM 
          variants v
        JOIN
          order_items ois ON ois.variant_id = v.id
        WHERE
          v.product_id = p.id
      )
      
  `);
  // const [rows] = await pool.query(`
  //     SELECT 
  //       p.id,
  //       p.name
  //     FROM
  //       products p
  //     LEFT JOIN (
  //       SELECT
  //         v.product_id
  //       FROM 
  //         order_items ois
  //       JOIN variants v ON ois.variant_id = v.id
  //     ) as soldVariants ON soldVariants.product_id = p.id
  //     WHERE 
  //       soldVariants.product_id IS NULL
  // `);

  return rows as UnsoldProduct[];
}

export async function unsoldProductsDrizzle(): Promise<UnsoldProduct[]> {
  return db.select({
    id: products.id,
    name: products.name,
  })
    .from(products)
    .where(notExists(
      db.select({
        product_id: variants.productId,
      })
        .from(variants)
        .innerJoin(orderItems, eq(variants.id, orderItems.variantId))
        .where(eq(products.id, variants.productId))
    ))
}