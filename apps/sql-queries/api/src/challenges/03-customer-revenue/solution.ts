import { customers, orders, transactions } from '@dc/db-core';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { CustomerRevenue } from './challenge';

export async function customerRevenueRaw(): Promise<CustomerRevenue[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.email AS email,
            CAST(COALESCE(SUM(CASE t.type WHEN 'charge' THEN t.amount_cents WHEN 'refund' THEN -t.amount_cents END), 0) AS SIGNED) AS netCents
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id
       LEFT JOIN transactions t ON t.order_id = o.id AND t.status = 'succeeded'
      GROUP BY c.id, c.email
      ORDER BY netCents DESC, c.email ASC`,
  );
  return rows as CustomerRevenue[];
}

export async function customerRevenueDrizzle(): Promise<CustomerRevenue[]> {
  const net = sql<number>`CAST(COALESCE(SUM(CASE ${transactions.type} WHEN 'charge' THEN ${transactions.amountCents} WHEN 'refund' THEN -${transactions.amountCents} END), 0) AS SIGNED)`;
  return db
    .select({ email: customers.email, netCents: net.mapWith(Number) })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .leftJoin(transactions, and(eq(transactions.orderId, orders.id), eq(transactions.status, 'succeeded')))
    .groupBy(customers.id, customers.email)
    .orderBy(desc(net), customers.email);
}
