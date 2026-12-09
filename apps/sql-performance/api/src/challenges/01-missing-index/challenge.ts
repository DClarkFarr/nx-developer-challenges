import { orders } from '@dc/db-core';
import { and, gte, lt } from 'drizzle-orm';
import type { Ctx } from '../../perf';

/**
 * DDL that runs before the queries below. Names MUST start with `idx_`.
 * TODO: add the index that makes `ordersPlacedBetween` cheap, then press Run in the lab (or run the spec).
 */
export const indexes: string[] = [
  // 'CREATE INDEX idx_… ON orders (…)',
];

export type OrderRow = { id: number; customerId: number; totalCents: number; createdAt: string };

/** Orders placed in [from, to), oldest first. Correct, but it scans the whole table until you add an index. */
export async function ordersPlacedBetweenRaw(ctx: Ctx, from: string, to: string): Promise<OrderRow[]> {
  return ctx.query<OrderRow>(
    `SELECT id, customer_id AS customerId, total_cents AS totalCents, created_at AS createdAt
       FROM orders
      WHERE created_at >= ? AND created_at < ?
      ORDER BY created_at, id`,
    [from, to],
  );
}

export async function ordersPlacedBetweenDrizzle(ctx: Ctx, from: string, to: string): Promise<OrderRow[]> {
  return ctx.db
    .select({ id: orders.id, customerId: orders.customerId, totalCents: orders.totalCents, createdAt: orders.createdAt })
    .from(orders)
    .where(and(gte(orders.createdAt, from), lt(orders.createdAt, to)))
    .orderBy(orders.createdAt, orders.id);
}
