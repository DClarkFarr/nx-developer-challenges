import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { SIZE } from '../../seed';
import { check, measure, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const FROM = '2025-06-01 00:00:00';
const TO = '2025-06-01 06:00:00';

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  await syncIndexes(mod.indexes);
  const fn = form === 'raw' ? mod.ordersPlacedBetweenRaw : mod.ordersPlacedBetweenDrizzle;
  const [expected] = await pool.query<RowDataPacket[]>(
    `SELECT id, customer_id AS customerId, total_cents AS totalCents, created_at AS createdAt
       FROM orders WHERE created_at >= ? AND created_at < ? ORDER BY created_at, id`,
    [FROM, TO],
  );
  const m = await measure((ctx) => fn(ctx, FROM, TO));
  const budget = expected.length * 3 + 100;
  return outcome([m], [
    check('returns the right orders', same(m.result, expected) && expected.length > 0, `${m.result.length} rows returned, ${expected.length} expected`),
    check('reads few rows', m.rowsRead <= budget, `${m.rowsRead} rows read (budget ${budget}; a full scan reads ~${SIZE.orders})`),
  ]);
}
