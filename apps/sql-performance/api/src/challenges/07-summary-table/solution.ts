import { dailyVariantStats } from '@dc/db-core';
import { and, between, eq, sql } from 'drizzle-orm';
import type { Ctx } from '../../perf';
import type { Revenue } from './challenge';

// the table's unique key is (day, variant_id); this query filters variant first, then a day range
export const indexes: string[] = ['CREATE INDEX idx_stats_variant_day ON daily_variant_stats (variant_id, day)'];

const REBUILD = `INSERT INTO daily_variant_stats (day, variant_id, units_sold, revenue_cents)
  SELECT DATE(o.created_at), oi.variant_id, SUM(oi.quantity), SUM(oi.quantity * oi.unit_price_cents)
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
   WHERE o.status IN ('paid', 'shipped')
   GROUP BY DATE(o.created_at), oi.variant_id`;

export async function rebuildDailyStatsRaw(ctx: Ctx): Promise<void> {
  await ctx.query('DELETE FROM daily_variant_stats');
  await ctx.query(REBUILD);
}

export async function rebuildDailyStatsDrizzle(ctx: Ctx): Promise<void> {
  await ctx.db.execute(sql`DELETE FROM daily_variant_stats`);
  await ctx.db.execute(sql.raw(REBUILD));
}

export async function variantRevenueRaw(ctx: Ctx, variantId: number, fromDay: string, toDay: string): Promise<Revenue> {
  const [row] = await ctx.query<Revenue>(
    `SELECT COALESCE(SUM(units_sold), 0) AS unitsSold, COALESCE(SUM(revenue_cents), 0) AS revenueCents
       FROM daily_variant_stats WHERE variant_id = ? AND day BETWEEN ? AND ?`,
    [variantId, fromDay, toDay],
  );
  return row!;
}

export async function variantRevenueDrizzle(ctx: Ctx, variantId: number, fromDay: string, toDay: string): Promise<Revenue> {
  const [row] = await ctx.db
    .select({
      unitsSold: sql<number>`COALESCE(SUM(${dailyVariantStats.unitsSold}), 0)`.mapWith(Number),
      revenueCents: sql<number>`COALESCE(SUM(${dailyVariantStats.revenueCents}), 0)`.mapWith(Number),
    })
    .from(dailyVariantStats)
    .where(and(eq(dailyVariantStats.variantId, variantId), between(dailyVariantStats.day, fromDay, toDay)));
  return row!;
}
