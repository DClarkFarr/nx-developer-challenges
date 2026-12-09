import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../db';
import { check, measure, outcome, same, syncIndexes, type Form, type Outcome } from '../../perf';
import type * as Mod from './challenge';

const LIMIT = 10;
const MAX_QUERIES = 2;

export async function scenario(mod: typeof Mod, form: Form): Promise<Outcome> {
  await syncIndexes(mod.indexes);
  const fn = form === 'raw' ? mod.recentOrderSummariesRaw : mod.recentOrderSummariesDrizzle;

  // a customer with plenty of orders, so an N+1 implementation really fires many queries
  const [pick] = await pool.query<RowDataPacket[]>(
    `SELECT customer_id AS id FROM orders GROUP BY customer_id HAVING COUNT(*) >= 5 ORDER BY customer_id LIMIT 1`,
  );
  const customerId = Number(pick[0]?.['id'] ?? 1);

  const [os] = await pool.query<RowDataPacket[]>(
    `SELECT id, total_cents AS totalCents FROM orders WHERE customer_id = ? ORDER BY id DESC LIMIT ?`,
    [customerId, LIMIT],
  );
  const [items] = await pool.query<RowDataPacket[]>(
    `SELECT oi.order_id AS orderId, v.sku, oi.quantity FROM order_items oi JOIN variants v ON v.id = oi.variant_id
      WHERE oi.order_id IN (?) ORDER BY oi.id`,
    [os.map((o) => o['id'])],
  );
  const expected = os.map((o) => ({
    orderId: o['id'],
    totalCents: o['totalCents'],
    items: items.filter((i) => i['orderId'] === o['id']).map((i) => ({ sku: i['sku'], quantity: i['quantity'] })),
  }));

  const m = await measure((ctx) => fn(ctx, customerId, LIMIT));
  return outcome([m], [
    check('returns the same summaries', same(m.result, expected) && expected.length >= 5, `${m.result.length} orders returned, ${expected.length} expected (customer ${customerId})`),
    check(`issues at most ${MAX_QUERIES} queries`, m.queries.length <= MAX_QUERIES, `${m.queries.length} queries for ${expected.length} orders`),
  ]);
}
