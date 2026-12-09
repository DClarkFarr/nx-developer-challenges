import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { SIZE } from '../../seed';
import { check, measure, nextDay, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const DAY = '2025-09-15';

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  await syncIndexes(mod.indexes);
  const fn = form === 'raw' ? mod.ordersOnDayRaw : mod.ordersOnDayDrizzle;
  const [expected] = await pool.query<RowDataPacket[]>(
    `SELECT id, total_cents AS totalCents, created_at AS createdAt FROM orders WHERE created_at >= ? AND created_at < ? ORDER BY id`,
    [`${DAY} 00:00:00`, `${nextDay(DAY)} 00:00:00`],
  );
  const m = await measure((ctx) => fn(ctx, DAY));
  const budget = expected.length * 3 + 100;
  return outcome([m], [
    check('returns every order of that day', same(m.result, expected) && expected.length > 0, `${m.result.length} rows returned, ${expected.length} expected`),
    check('uses the created_at index', m.rowsRead <= budget, `${m.rowsRead} rows read (budget ${budget}; a full scan reads ~${SIZE.orders})`),
  ]);
}
