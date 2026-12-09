import { orders } from '@dc/db-core';
import { and, desc, eq, gte } from 'drizzle-orm';
import type { Ctx } from '../../perf';

/** TODO: one composite index so recentOrdersWithStatus reads ~`limit` rows and needs no sort. Names start with `idx_`. */
export const indexes: string[] = [
  // 'CREATE INDEX idx_… ON orders (…, …)',
];

export type OrderStatus = (typeof orders.$inferSelect)['status'];
export type OrderRow = { id: number; customerId: number; totalCents: number; createdAt: string };

/** Newest `limit` orders with `status` created at or after `since`. */
export async function recentOrdersWithStatusRaw(ctx: Ctx, status: OrderStatus, since: string, limit: number): Promise<OrderRow[]> {
  return ctx.query<OrderRow>(
    `SELECT id, customer_id AS customerId, total_cents AS totalCents, created_at AS createdAt
       FROM orders
      WHERE status = ? AND created_at >= ?
      ORDER BY created_at DESC
      LIMIT ?`,
    [status, since, limit],
  );
}

export async function recentOrdersWithStatusDrizzle(ctx: Ctx, status: OrderStatus, since: string, limit: number): Promise<OrderRow[]> {
  return ctx.db
    .select({ id: orders.id, customerId: orders.customerId, totalCents: orders.totalCents, createdAt: orders.createdAt })
    .from(orders)
    .where(and(eq(orders.status, status), gte(orders.createdAt, since)))
    .orderBy(desc(orders.createdAt))
    .limit(limit);
}
