import { todo } from '@dc/challenge-kit';
import type { Ctx } from '../../perf';
// import { dailyVariantStats } from '@dc/db-core';
// import { and, between, eq, sql } from 'drizzle-orm';

/** TODO: an index so variantRevenue reads a few dozen rows. Names start with `idx_`. */
export const indexes: string[] = [
  // 'CREATE INDEX idx_… ON daily_variant_stats (…, …)',
];

export type Revenue = { unitsSold: number; revenueCents: number };

/**
 * Fill daily_variant_stats (day × variant) from orders + order_items for orders with status paid/shipped.
 * Must be safe to run repeatedly.
 */
export async function rebuildDailyStatsRaw(_ctx: Ctx): Promise<void> {
  return todo('07 rebuildDailyStatsRaw');
}

export async function rebuildDailyStatsDrizzle(_ctx: Ctx): Promise<void> {
  return todo('07 rebuildDailyStatsDrizzle');
}

/** Units and revenue for one variant over the inclusive day range, read from the summary table. */
export async function variantRevenueRaw(_ctx: Ctx, _variantId: number, _fromDay: string, _toDay: string): Promise<Revenue> {
  return todo('07 variantRevenueRaw');
}

export async function variantRevenueDrizzle(_ctx: Ctx, _variantId: number, _fromDay: string, _toDay: string): Promise<Revenue> {
  return todo('07 variantRevenueDrizzle');
}
