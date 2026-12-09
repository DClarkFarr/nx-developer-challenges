import { orderItems, orders, variants } from '@dc/db-core';
import { desc, eq } from 'drizzle-orm';
import type { Ctx } from '../../perf';

/** No index work here: the foreign-key indexes already exist. The cost is in the NUMBER of queries. */
export const indexes: string[] = [];

export type OrderSummary = { orderId: number; totalCents: number; items: { sku: string; quantity: number }[] };

/**
 * The customer's `limit` newest orders, each with its items (ordered by order_items.id).
 * TODO: this issues 1 + N queries. Make it 2 or fewer.
 */
export async function recentOrderSummariesRaw(ctx: Ctx, customerId: number, limit: number): Promise<OrderSummary[]> {
  const rows = await ctx.query<{ orderId: number; totalCents: number }>(
    `SELECT id AS orderId, total_cents AS totalCents FROM orders WHERE customer_id = ? ORDER BY id DESC LIMIT ?`,
    [customerId, limit],
  );
  const out: OrderSummary[] = [];
  for (const o of rows) {
    const items = await ctx.query<{ sku: string; quantity: number }>(
      `SELECT v.sku, oi.quantity FROM order_items oi JOIN variants v ON v.id = oi.variant_id WHERE oi.order_id = ? ORDER BY oi.id`,
      [o.orderId],
    );
    out.push({ orderId: o.orderId, totalCents: o.totalCents, items });
  }
  return out;
}

export async function recentOrderSummariesDrizzle(ctx: Ctx, customerId: number, limit: number): Promise<OrderSummary[]> {
  const rows = await ctx.db
    .select({ orderId: orders.id, totalCents: orders.totalCents })
    .from(orders)
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.id))
    .limit(limit);
  const out: OrderSummary[] = [];
  for (const o of rows) {
    const items = await ctx.db
      .select({ sku: variants.sku, quantity: orderItems.quantity })
      .from(orderItems)
      .innerJoin(variants, eq(variants.id, orderItems.variantId))
      .where(eq(orderItems.orderId, o.orderId))
      .orderBy(orderItems.id);
    out.push({ orderId: o.orderId, totalCents: o.totalCents, items });
  }
  return out;
}
