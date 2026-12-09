import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { SIZE } from '../../seed';
import { check, measure, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const TERM = 'Alpine Beanie';
const BUDGET = 5000;

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  await syncIndexes(mod.indexes);
  const fn = form === 'raw' ? mod.searchProductsRaw : mod.searchProductsDrizzle;
  const [expected] = await pool.query<RowDataPacket[]>(`SELECT id, name FROM products WHERE name LIKE ? ORDER BY id`, [`%${TERM}%`]);
  const m = await measure((ctx) => fn(ctx, TERM));
  const out = await outcome([m], []);
  const access = out.plans.flatMap((p) => p.tables).find((t) => t.table === 'products');
  out.checks.push(
    check('finds exactly the matching products', same(m.result, expected) && expected.length > 0, `${m.result.length} rows returned, ${expected.length} expected`),
    check('reads few rows', m.rowsRead <= BUDGET, `${m.rowsRead} rows read (budget ${BUDGET}; a scan reads ~${SIZE.products})`),
    check('uses the FULLTEXT index', access?.access === 'fulltext', access ? `access=${access.access}, key=${access.key ?? 'none'}` : 'products was not in the plan'),
  );
  return out;
}
