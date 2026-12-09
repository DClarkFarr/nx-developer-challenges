import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { check, measure, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const VARIANT = 7; // one of the 50 "hot" variants (30% of all order lines)
const FROM_DAY = '2025-06-01';
const TO_DAY = '2025-06-30';
const BUDGET = 100;

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  await syncIndexes(mod.indexes);
  const rebuild = form === 'raw' ? mod.rebuildDailyStatsRaw : mod.rebuildDailyStatsDrizzle;
  const read = form === 'raw' ? mod.variantRevenueRaw : mod.variantRevenueDrizzle;

  await pool.query('DELETE FROM daily_variant_stats');
  const first = await measure((ctx) => rebuild(ctx));
  let repeatError = '';
  try {
    await measure((ctx) => rebuild(ctx)); // a retried job must not fail or double the numbers
  } catch (e) {
    repeatError = e instanceof Error ? e.message : String(e);
  }

  const [truth] = await pool.query<RowDataPacket[]>(
    `SELECT COALESCE(SUM(oi.quantity), 0) AS unitsSold, COALESCE(SUM(oi.quantity * oi.unit_price_cents), 0) AS revenueCents
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE oi.variant_id = ? AND o.status IN ('paid', 'shipped') AND o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)`,
    [VARIANT, `${FROM_DAY} 00:00:00`, TO_DAY],
  );
  const expected = { unitsSold: Number(truth[0]?.['unitsSold']), revenueCents: Number(truth[0]?.['revenueCents']) };

  const m = await measure((ctx) => read(ctx, VARIANT, FROM_DAY, TO_DAY));
  const got = { unitsSold: Number(m.result.unitsSold), revenueCents: Number(m.result.revenueCents) };
  const [cnt] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM daily_variant_stats');

  const out = await outcome([m], [
    check('rebuild fills the summary table', Number(cnt[0]?.['n']) > 0, `${cnt[0]?.['n']} summary rows (rebuild #1 took ${(first.ms / 1000).toFixed(1)}s)`),
    check('rebuild is safe to run twice', repeatError === '', repeatError || 'second run succeeded'),
    check('totals match the raw order lines', same(got, expected) && expected.unitsSold > 0, `got ${JSON.stringify(got)}, expected ${JSON.stringify(expected)}`),
    check('the lookup reads few rows', m.rowsRead <= BUDGET, `${m.rowsRead} rows read (budget ${BUDGET}). Does an index lead with variant_id?`),
  ]);
  out.sample = [{ variantId: VARIANT, fromDay: FROM_DAY, toDay: TO_DAY, ...got }];
  return out;
}
