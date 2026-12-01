import { customers, orderItems, orders, variants } from '@dc/db-core';
import { eq } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { OrderLine } from './challenge';

export async function orderLinesRaw(): Promise<OrderLine[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT o.id AS orderId, c.email AS email, v.sku AS sku, oi.quantity AS quantity
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       JOIN order_items oi ON oi.order_id = o.id
       JOIN variants v ON v.id = oi.variant_id
      WHERE o.status = 'paid'
      ORDER BY o.id, v.sku`,
  );
  return rows as OrderLine[];
}

export async function orderLinesDrizzle(): Promise<OrderLine[]> {
  return db
    .select({ orderId: orders.id, email: customers.email, sku: variants.sku, quantity: orderItems.quantity })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .innerJoin(variants, eq(variants.id, orderItems.variantId))
    .where(eq(orders.status, 'paid'))
    .orderBy(orders.id, variants.sku);
}
