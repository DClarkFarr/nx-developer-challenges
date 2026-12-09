import { orderItems, orders, variants } from '@dc/db-core';
import { desc, eq, inArray } from 'drizzle-orm';
import type { Ctx } from '../../perf';
import type { OrderSummary } from './challenge';

export const indexes: string[] = [];

const assemble = (
  os: { orderId: number; totalCents: number }[],
  items: { orderId: number; sku: string; quantity: number }[],
): OrderSummary[] => {
  const byOrder = new Map<number, { sku: string; quantity: number }[]>();
  for (const i of items) {
    const list = byOrder.get(i.orderId) ?? [];
    list.push({ sku: i.sku, quantity: i.quantity });
    byOrder.set(i.orderId, list);
  }
  return os.map((o) => ({ orderId: o.orderId, totalCents: o.totalCents, items: byOrder.get(o.orderId) ?? [] }));
};

export async function recentOrderSummariesRaw(ctx: Ctx, customerId: number, limit: number): Promise<OrderSummary[]> {
  const os = await ctx.query<{ orderId: number; totalCents: number }>(
    `SELECT id AS orderId, total_cents AS totalCents FROM orders WHERE customer_id = ? ORDER BY id DESC LIMIT ?`,
    [customerId, limit],
  );
  if (os.length === 0) return [];
  const items = await ctx.query<{ orderId: number; sku: string; quantity: number }>(
    `SELECT oi.order_id AS orderId, v.sku, oi.quantity
       FROM order_items oi JOIN variants v ON v.id = oi.variant_id
      WHERE oi.order_id IN (?) ORDER BY oi.id`,
    [os.map((o) => o.orderId)],
  );
  return assemble(os, items);
}

export async function recentOrderSummariesDrizzle(ctx: Ctx, customerId: number, limit: number): Promise<OrderSummary[]> {
  const os = await ctx.db
    .select({ orderId: orders.id, totalCents: orders.totalCents })
    .from(orders)
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.id))
    .limit(limit);
  if (os.length === 0) return [];
  const items = await ctx.db
    .select({ orderId: orderItems.orderId, sku: variants.sku, quantity: orderItems.quantity })
    .from(orderItems)
    .innerJoin(variants, eq(variants.id, orderItems.variantId))
    .where(inArray(orderItems.orderId, os.map((o) => o.orderId)))
    .orderBy(orderItems.id);
  return assemble(os, items);
}
