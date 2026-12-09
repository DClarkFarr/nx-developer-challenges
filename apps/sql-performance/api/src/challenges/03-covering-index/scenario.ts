import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { check, measure, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const SINCE = '2025-12-01 00:00:00';
const LIMIT = 10;

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  await syncIndexes(mod.indexes);
  const fn = form === 'raw' ? mod.topSpendersSinceRaw : mod.topSpendersSinceDrizzle;
  const [expected] = await pool.query<RowDataPacket[]>(
    `SELECT customer_id AS customerId, COUNT(*) AS orderCount, SUM(total_cents) AS revenueCents
       FROM orders WHERE created_at >= ? GROUP BY customer_id ORDER BY SUM(total_cents) DESC, customer_id LIMIT ?`,
    [SINCE, LIMIT],
  );
  const m = await measure((ctx) => fn(ctx, SINCE, LIMIT));
  const out = await outcome([m], []);
  const ordersAccess = out.plans.flatMap((p) => p.tables).find((t) => t.table === 'orders');
  out.checks.push(
    check('returns the right top spenders', same(m.result, expected) && expected.length === LIMIT, `${m.result.length} rows returned, ${expected.length} expected`),
    check(
      'is answered from the index alone (EXPLAIN: Using index)',
      ordersAccess?.usingIndex === true,
      ordersAccess ? `access=${ordersAccess.access}, key=${ordersAccess.key ?? 'none'}, covering=${ordersAccess.usingIndex}` : 'orders was not in the plan',
    ),
  );
  return out;
}
