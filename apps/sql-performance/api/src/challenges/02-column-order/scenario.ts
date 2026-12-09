import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { check, measure, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const STATUS = 'refunded' as const;
const SINCE = '2025-03-01 00:00:00';
const LIMIT = 25;
const BUDGET = 100;

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  await syncIndexes(mod.indexes);
  const fn = form === 'raw' ? mod.recentOrdersWithStatusRaw : mod.recentOrdersWithStatusDrizzle;
  const [expected] = await pool.query<RowDataPacket[]>(
    `SELECT id, customer_id AS customerId, total_cents AS totalCents, created_at AS createdAt
       FROM orders WHERE status = ? AND created_at >= ? ORDER BY created_at DESC LIMIT ?`,
    [STATUS, SINCE, LIMIT],
  );
  const m = await measure((ctx) => fn(ctx, STATUS, SINCE, LIMIT));
  const out = await outcome([m], []);
  const filesort = out.plans.some((p) => p.filesort);
  out.checks.push(
    check('returns the right orders', same(m.result, expected) && expected.length === LIMIT, `${m.result.length} rows returned, ${expected.length} expected`),
    check('reads about as many rows as it returns', m.rowsRead <= BUDGET, `${m.rowsRead} rows read (budget ${BUDGET})`),
    check('needs no filesort', !filesort, filesort ? 'EXPLAIN shows Using filesort' : 'rows come out of the index already sorted'),
  );
  return out;
}
