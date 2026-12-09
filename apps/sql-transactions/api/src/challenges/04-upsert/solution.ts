import { dailyVariantStats } from '@dc/db-core';
import { sql } from 'drizzle-orm';
import { db, pool } from '../../db';
import type { Sale } from './challenge';

export async function recordSaleRaw(s: Sale): Promise<void> {
  await pool.query(
    `INSERT INTO daily_variant_stats (day, variant_id, units_sold, revenue_cents)
     VALUES (?, ?, ?, ?) AS new
     ON DUPLICATE KEY UPDATE
       units_sold = units_sold + new.units_sold,
       revenue_cents = revenue_cents + new.revenue_cents`,
    [s.day, s.variantId, s.units, s.revenueCents],
  );
}

export async function recordSaleDrizzle(s: Sale): Promise<void> {
  await db
    .insert(dailyVariantStats)
    .values({ day: s.day, variantId: s.variantId, unitsSold: s.units, revenueCents: s.revenueCents })
    .onDuplicateKeyUpdate({
      set: {
        unitsSold: sql`${dailyVariantStats.unitsSold} + ${s.units}`,
        revenueCents: sql`${dailyVariantStats.revenueCents} + ${s.revenueCents}`,
      },
    });
}
