import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { check, explainSelects, measure, nextDay, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const A = { type: 'order', id: 1234, limit: 20 };
const B = { type: 'product', day: '2025-06-15' };
const MAX_INDEXES = 2;

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  const tooMany = mod.indexes.length > MAX_INDEXES;
  await syncIndexes(tooMany ? [] : mod.indexes);
  const timeline = form === 'raw' ? mod.entityTimelineRaw : mod.entityTimelineDrizzle;
  const activity = form === 'raw' ? mod.activityOnDayRaw : mod.activityOnDayDrizzle;

  const [expA] = await pool.query<RowDataPacket[]>(
    `SELECT id, action, created_at AS createdAt FROM logs WHERE entity_type = ? AND entity_id = ? ORDER BY created_at DESC LIMIT ?`,
    [A.type, A.id, A.limit],
  );
  const [expB] = await pool.query<RowDataPacket[]>(
    `SELECT action, COUNT(*) AS total FROM logs WHERE entity_type = ? AND created_at >= ? AND created_at < ? GROUP BY action ORDER BY action`,
    [B.type, `${B.day} 00:00:00`, `${nextDay(B.day)} 00:00:00`],
  );
  const matchesB = expB.reduce((s, r) => s + Number(r['total']), 0);

  const mA = await measure((ctx) => timeline(ctx, A.type, A.id, A.limit));
  const mB = await measure((ctx) => activity(ctx, B.type, B.day));
  const filesortA = (await explainSelects(mA.queries)).some((p) => p.filesort);
  const budgetB = matchesB * 2 + 200;

  return outcome([mA, mB], [
    check(`at most ${MAX_INDEXES} indexes`, !tooMany, `${mod.indexes.length} declared${tooMany ? ' (none were created, drop the redundant ones)' : ''}`),
    check('A returns the 20 newest entries', same(mA.result, expA) && expA.length === A.limit, `${mA.result.length} rows returned, ${expA.length} expected`),
    check('A reads about 20 rows', mA.rowsRead <= 100, `${mA.rowsRead} rows read (budget 100)`),
    check('A needs no filesort', !filesortA, filesortA ? 'EXPLAIN shows Using filesort' : 'rows come out of the index in order'),
    check('B returns the right counts', same(mB.result, expB) && expB.length > 0, `${JSON.stringify(mB.result)}`),
    check('B reads about as many rows as match', mB.rowsRead <= budgetB, `${mB.rowsRead} rows read (budget ${budgetB}; ${matchesB} logs match)`),
  ]);
}
