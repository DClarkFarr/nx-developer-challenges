import { orders } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { LatestOrder } from './challenge';

export async function latestOrderPerCustomerRaw(): Promise<LatestOrder[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT customer_id AS customerId, id AS orderId
       FROM (
         SELECT o.id, o.customer_id,
                ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.created_at DESC, o.id DESC) AS rn
           FROM orders o
       ) ranked
      WHERE rn = 1
      ORDER BY customer_id`,
  );
  return rows as LatestOrder[];
}

export async function latestOrderPerCustomerDrizzle(): Promise<LatestOrder[]> {
  const ranked = db
    .select({
      customerId: orders.customerId,
      orderId: orders.id,
      rn: sql<number>`ROW_NUMBER() OVER (PARTITION BY ${orders.customerId} ORDER BY ${orders.createdAt} DESC, ${orders.id} DESC)`.as('rn'),
    })
    .from(orders)
    .as('ranked');
  return db
    .select({ customerId: ranked.customerId, orderId: ranked.orderId })
    .from(ranked)
    .where(eq(ranked.rn, 1))
    .orderBy(ranked.customerId);
}
