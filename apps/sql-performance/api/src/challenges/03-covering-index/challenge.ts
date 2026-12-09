import { orders } from '@dc/db-core';
import { gte, sql } from 'drizzle-orm';
import type { Ctx } from '../../perf';

/** TODO: a covering index for topSpendersSince: every orders column the query reads must be in it. Names start with `idx_`. */
export const indexes: string[] = [
  // 'CREATE INDEX idx_… ON orders (…, …, …)',
];

export type Spender = { customerId: number; orderCount: number; revenueCents: number };

export async function topSpendersSinceRaw(ctx: Ctx, since: string, limit: number): Promise<Spender[]> {
  return ctx.query<Spender>(
    `SELECT customer_id AS customerId, COUNT(*) AS orderCount, SUM(total_cents) AS revenueCents
       FROM orders
      WHERE created_at >= ?
      GROUP BY customer_id
      ORDER BY SUM(total_cents) DESC, customer_id
      LIMIT ?`,
    [since, limit],
  );
}

export async function topSpendersSinceDrizzle(ctx: Ctx, since: string, limit: number): Promise<Spender[]> {
  return ctx.db
    .select({
      customerId: orders.customerId,
      orderCount: sql<number>`COUNT(*)`.mapWith(Number),
      revenueCents: sql<number>`SUM(${orders.totalCents})`.mapWith(Number),
    })
    .from(orders)
    .where(gte(orders.createdAt, since))
    .groupBy(orders.customerId)
    .orderBy(sql`SUM(${orders.totalCents}) DESC`, orders.customerId)
    .limit(limit);
}
