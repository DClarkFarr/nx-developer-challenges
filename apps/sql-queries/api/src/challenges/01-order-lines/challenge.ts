
import { db, pool } from '../../db';
import { customers, orderItems, orders, variants } from '@dc/db-core';
import { eq } from 'drizzle-orm';

export type OrderLine = { orderId: number; email: string; sku: string; quantity: number };

/** Raw SQL form: use `pool.query(...)` from ../../db */
export async function orderLinesRaw(): Promise<OrderLine[]> {
  const [rows] = await pool.query(`
      SELECT 
        orders.id AS orderId,
        customers.email,
        order_items.quantity,
        variants.sku
      FROM 
        orders
      JOIN customers ON orders.customer_id = customers.id
      JOIN order_items ON order_items.order_id = orders.id
      JOIN variants ON order_items.variant_id = variants.id
      WHERE
        orders.status = 'paid'
      ORDER BY 
        orders.id ASC,
        variants.sku ASC;
  `);

  return rows as OrderLine[];
}

/** Drizzle form: use `db.select(...).from(...).innerJoin(...)` */
export async function orderLinesDrizzle(): Promise<OrderLine[]> {
  return db.select({
    orderId: orders.id,
    email: customers.email,
    quantity: orderItems.quantity,
    sku: variants.sku,
  })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .innerJoin(orderItems, eq(orders.id, orderItems.orderId))
    .innerJoin(variants, eq(orderItems.variantId, variants.id))
    .where(eq(orders.status, 'paid'))
    .orderBy(orders.id, variants.sku);
}
