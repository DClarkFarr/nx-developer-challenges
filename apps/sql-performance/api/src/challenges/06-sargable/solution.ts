import { orders } from '@dc/db-core';
import { and, gte, lt } from 'drizzle-orm';
import { nextDay, type Ctx } from '../../perf';
import type { OrderRow } from './challenge';

export const indexes: string[] = ['CREATE INDEX idx_orders_created_at ON orders (created_at)'];

export async function ordersOnDayRaw(ctx: Ctx, day: string): Promise<OrderRow[]> {
  return ctx.query<OrderRow>(
    `SELECT id, total_cents AS totalCents, created_at AS createdAt
       FROM orders WHERE created_at >= ? AND created_at < ? ORDER BY id`,
    [`${day} 00:00:00`, `${nextDay(day)} 00:00:00`],
  );
}

export async function ordersOnDayDrizzle(ctx: Ctx, day: string): Promise<OrderRow[]> {
  return ctx.db
    .select({ id: orders.id, totalCents: orders.totalCents, createdAt: orders.createdAt })
    .from(orders)
    .where(and(gte(orders.createdAt, `${day} 00:00:00`), lt(orders.createdAt, `${nextDay(day)} 00:00:00`)))
    .orderBy(orders.id);
}
