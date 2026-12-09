import { orders } from '@dc/db-core';
import { sql } from 'drizzle-orm';
import type { Ctx } from '../../perf';
// import { nextDay } from '../../perf';   // nextDay('2025-09-15') === '2025-09-16'

/** The index already exists. The query is the problem. */
export const indexes: string[] = ['CREATE INDEX idx_orders_created_at ON orders (created_at)'];

export type OrderRow = { id: number; totalCents: number; createdAt: string };

/**
 * Orders placed on calendar day `day` (YYYY-MM-DD), by id.
 * TODO: DATE(created_at) = ? is not sargable. Rewrite it as a range on the bare column (both forms).
 */
export async function ordersOnDayRaw(ctx: Ctx, day: string): Promise<OrderRow[]> {
  return ctx.query<OrderRow>(
    `SELECT id, total_cents AS totalCents, created_at AS createdAt FROM orders WHERE DATE(created_at) = ? ORDER BY id`,
    [day],
  );
}

export async function ordersOnDayDrizzle(ctx: Ctx, day: string): Promise<OrderRow[]> {
  return ctx.db
    .select({ id: orders.id, totalCents: orders.totalCents, createdAt: orders.createdAt })
    .from(orders)
    .where(sql`DATE(${orders.createdAt}) = ${day}`)
    .orderBy(orders.id);
}
