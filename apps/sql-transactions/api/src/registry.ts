import { NotImplementedError, type Form } from '@dc/challenge-kit';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from './db';
import type { OrderLineInput } from './challenges/01-place-order/challenge';

// With SOLUTIONS=1 the API serves the reference solutions, handy to see the finished labs pass.
const use = process.env['SOLUTIONS'] === '1';
const m01 = () => (use ? import('./challenges/01-place-order/solution') : import('./challenges/01-place-order/challenge'));
const m02 = () => (use ? import('./challenges/02-oversell/solution') : import('./challenges/02-oversell/challenge'));
const m03 = () => (use ? import('./challenges/03-optimistic-update/solution') : import('./challenges/03-optimistic-update/challenge'));
const m04 = () => (use ? import('./challenges/04-upsert/solution') : import('./challenges/04-upsert/challenge'));
const m05 = () => (use ? import('./challenges/05-idempotent-payment/solution') : import('./challenges/05-idempotent-payment/challenge'));
const m06 = () => (use ? import('./challenges/06-deadlock/solution') : import('./challenges/06-deadlock/challenge'));
const m07 = () => (use ? import('./challenges/07-skip-locked-queue/solution') : import('./challenges/07-skip-locked-queue/challenge'));
const m08 = () => (use ? import('./challenges/08-snapshot-read/solution') : import('./challenges/08-snapshot-read/challenge'));

export type ScenarioResult = { passed: boolean; summary: string; rows: Record<string, unknown>[] };

export type Entry = {
  slug: string;
  id: string; // folder name under src/challenges
  title: string;
  level: 1 | 2 | 3 | 4;
  blurb: string;
  /** "implement": starts as a TODO. "fix-the-bug": starts working-but-wrong, so there is nothing to probe. */
  kind: 'implement' | 'fix-the-bug';
  /** Harmless call with junk arguments, used only to tell whether the function still throws TODO. */
  probe?: (form: Form) => Promise<unknown>;
  /** Runs the concurrency/failure scenario against the live dev database and reports pass/fail. */
  scenario: (form: Form) => Promise<ScenarioResult>;
};

// ---------------------------------------------------------------------------------------------- helpers
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const money = (c: number) => `$${(c / 100).toFixed(2)}`;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const one = async (sql: string, params: unknown[] = []) => {
  const [rows] = await pool.query<RowDataPacket[]>(sql, params);
  return rows[0];
};
const count = async (table: string) => Number((await one(`SELECT COUNT(*) AS n FROM ${table}`))?.['n']);
const stockOf = async (id: number) => Number((await one('SELECT stock FROM variants WHERE id = ?', [id]))?.['stock']);

/** Turns a rejection into data, but lets "TODO: implement …" through so the API can answer 501. */
const settle = <T>(p: Promise<T>) =>
  p.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => {
      if (error instanceof NotImplementedError) throw error;
      return { ok: false as const, error };
    },
  );

/** Probes swallow every error except the TODO one. */
const probeOnly = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch (e) {
    if (e instanceof NotImplementedError) throw e;
  }
};

export async function placeOrderFor(form: Form, customerId: number, items: OrderLineInput[]) {
  const m = await m01();
  return form === 'raw' ? m.placeOrderRaw(customerId, items) : m.placeOrderDrizzle(customerId, items);
}

// ---------------------------------------------------------------------------------------------- registry
export const registry: Entry[] = [
  {
    slug: 'place-order', id: '01-place-order', title: 'Place an order atomically', level: 3, kind: 'implement',
    blurb: 'Decrement stock, create the order, items, charge and log in ONE transaction, or leave nothing behind.',
    probe: (form) => probeOnly(() => placeOrderFor(form, 0, [])),
    scenario: async (form) => {
      await pool.query('UPDATE variants SET stock = 10 WHERE id = 1');
      await pool.query('UPDATE variants SET stock = 3 WHERE id = 3');
      await pool.query('UPDATE variants SET stock = 2 WHERE id = 4');
      const ordersBefore = await count('orders');
      const bad = await settle(placeOrderFor(form, 1, [{ variantId: 1, quantity: 1 }, { variantId: 4, quantity: 5 }]));
      const stockAfterBad = await stockOf(1);
      const ordersAfterBad = await count('orders');
      const good = await settle(placeOrderFor(form, 1, [{ variantId: 1, quantity: 1 }, { variantId: 3, quantity: 1 }]));
      return {
        passed: !bad.ok && stockAfterBad === 10 && ordersAfterBad === ordersBefore && good.ok,
        summary: 'The failing order must leave no trace (TEE-S stock still 10, no new order); the valid one must succeed.',
        rows: [
          {
            attempt: '1 × TEE-S + 5 × TRAIL-9 (only 2 in stock)',
            outcome: bad.ok ? 'order placed (should have been rejected!)' : `rejected: ${errText(bad.error)}`,
            teeSStock: stockAfterBad,
            newOrders: ordersAfterBad - ordersBefore,
          },
          {
            attempt: '1 × TEE-S + 1 × HOOD-M',
            outcome: good.ok ? `order #${good.value.orderId} · ${money(good.value.totalCents)}` : `failed: ${errText(good.error)}`,
            teeSStock: await stockOf(1),
            newOrders: (await count('orders')) - ordersBefore,
          },
        ],
      };
    },
  },
  {
    slug: 'oversell', id: '02-oversell', title: 'Fix the oversell bug', level: 4, kind: 'fix-the-bug',
    blurb: 'Eight shoppers race for two pairs of shoes. Make stock impossible to oversell.',
    scenario: async (form) => {
      const m = await m02();
      const reserve = form === 'raw' ? m.reserveUnitRaw : m.reserveUnitDrizzle;
      await pool.query('UPDATE variants SET stock = 2 WHERE id = 4');
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) => settle(reserve(4, () => sleep(30))).then((r) => ({ buyer: i + 1, r }))),
      );
      const wins = results.filter((x) => x.r.ok && x.r.value).length;
      const stock = await stockOf(4);
      return {
        passed: wins === 2 && stock === 0,
        summary: `${wins} of 8 buyers got a pair; final stock is ${stock}. Expected exactly 2 buyers and stock 0.`,
        rows: results.map(({ buyer, r }) => ({ buyer, result: !r.ok ? `error: ${errText(r.error)}` : r.value ? 'got a pair' : 'sold out' })),
      };
    },
  },
  {
    slug: 'optimistic', id: '03-optimistic-update', title: 'Optimistic update', level: 3, kind: 'implement',
    blurb: 'Two admins edit the same price at once. Let exactly one win using a version column.',
    probe: async (form) => {
      const m = await m03();
      return probeOnly(() => (form === 'raw' ? m.updatePriceRaw(999999, 100, 0) : m.updatePriceDrizzle(999999, 100, 0)));
    },
    scenario: async (form) => {
      const m = await m03();
      const update = form === 'raw' ? m.updatePriceRaw : m.updatePriceDrizzle;
      await pool.query('UPDATE variants SET price_cents = 1500, version = 0 WHERE id = 1');
      const [a, b] = await Promise.all([settle(update(1, 1700, 0)), settle(update(1, 1900, 0))]);
      const row = await one('SELECT price_cents AS p, version AS v FROM variants WHERE id = 1');
      const wins = [a, b].filter((x) => x.ok && x.value.ok).length;
      const show = (x: typeof a) => (!x.ok ? `error: ${errText(x.error)}` : x.value.ok ? `applied → version ${x.value.version}` : 'rejected (stale version)');
      return {
        passed: wins === 1 && Number(row?.['v']) === 1,
        summary: `${wins} writer(s) applied. Expected exactly 1, and the version bumped from 0 to 1.`,
        rows: [
          { writer: 'Admin A (sets $17.00, saw v0)', outcome: show(a) },
          { writer: 'Admin B (sets $19.00, saw v0)', outcome: show(b) },
          { writer: 'Final row', outcome: `${money(Number(row?.['p']))} · version ${row?.['v']}` },
        ],
      };
    },
  },
  {
    slug: 'upsert', id: '04-upsert', title: 'Upsert sales stats', level: 2, kind: 'implement',
    blurb: 'Five sales land at once for the same day and variant. One row, correct totals.',
    probe: async (form) => {
      const m = await m04();
      const sale = { day: '1970-01-01', variantId: 999999, units: 0, revenueCents: 0 };
      return probeOnly(() => (form === 'raw' ? m.recordSaleRaw(sale) : m.recordSaleDrizzle(sale)));
    },
    scenario: async (form) => {
      const m = await m04();
      const record = form === 'raw' ? m.recordSaleRaw : m.recordSaleDrizzle;
      await pool.query("DELETE FROM daily_variant_stats WHERE day = '2026-01-01' AND variant_id = 1");
      const results = await Promise.all(
        Array.from({ length: 5 }, () => settle(record({ day: '2026-01-01', variantId: 1, units: 1, revenueCents: 1500 }))),
      );
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT units_sold AS unitsSold, revenue_cents AS revenueCents FROM daily_variant_stats WHERE day = '2026-01-01' AND variant_id = 1",
      );
      const failed = results.filter((r) => !r.ok).length;
      return {
        passed: failed === 0 && rows.length === 1 && Number(rows[0]['unitsSold']) === 5 && Number(rows[0]['revenueCents']) === 7500,
        summary: `${rows.length} row(s) for the day; ${failed} call(s) failed. Expected 1 row with 5 units / $75.00.`,
        rows: rows.length ? rows.map((r) => ({ unitsSold: r['unitsSold'], revenue: money(Number(r['revenueCents'])) })) : [{ unitsSold: '—', revenue: '—' }],
      };
    },
  },
  {
    slug: 'payment', id: '05-idempotent-payment', title: 'Idempotent payment', level: 3, kind: 'implement',
    blurb: 'A client retries the same payment five times at once. Charge exactly once.',
    probe: async (form) => {
      const m = await m05();
      const p = { orderId: 999999, amountCents: 1, idempotencyKey: 'probe' };
      return probeOnly(() => (form === 'raw' ? m.recordPaymentRaw(p) : m.recordPaymentDrizzle(p)));
    },
    scenario: async (form) => {
      const m = await m05();
      const pay = form === 'raw' ? m.recordPaymentRaw : m.recordPaymentDrizzle;
      await pool.query("DELETE FROM transactions WHERE idempotency_key = 'demo-key'");
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) => settle(pay({ orderId: 7, amountCents: 3000, idempotencyKey: 'demo-key' })).then((r) => ({ request: i + 1, r }))),
      );
      const rowCount = Number((await one("SELECT COUNT(*) AS n FROM transactions WHERE idempotency_key = 'demo-key'"))?.['n']);
      const oks = results.flatMap(({ r }) => (r.ok ? [r.value] : []));
      return {
        passed: rowCount === 1 && oks.length === 5 && new Set(oks.map((o) => o.transactionId)).size === 1 && oks.filter((o) => !o.replayed).length === 1,
        summary: `${rowCount} charge row(s) stored. Expected 1 row, 5 successful responses, exactly one non-replay, all with the same id.`,
        rows: results.map(({ request, r }) => ({
          request,
          outcome: r.ok ? `${r.value.replayed ? 'replay' : 'created'} · transaction #${r.value.transactionId}` : `error: ${errText(r.error)}`,
        })),
      };
    },
  },
  {
    slug: 'deadlock', id: '06-deadlock', title: 'Fix the deadlock', level: 4, kind: 'fix-the-bug',
    blurb: 'Stock transfers in opposite directions block each other forever. Break the cycle.',
    scenario: async (form) => {
      const m = await m06();
      const transfer = form === 'raw' ? m.transferStockRaw : m.transferStockDrizzle;
      await pool.query('UPDATE variants SET stock = 10 WHERE id = 1');
      await pool.query('UPDATE variants SET stock = 5 WHERE id = 2');
      const jobs: [string, number, number][] = [['TEE-S → TEE-M', 1, 2], ['TEE-M → TEE-S', 2, 1], ['TEE-S → TEE-M', 1, 2], ['TEE-M → TEE-S', 2, 1]];
      const results = await Promise.all(jobs.map(([label, from, to], i) => settle(transfer(from, to, 1, () => sleep(40))).then((r) => ({ n: i + 1, label, r }))));
      const [s1, s2] = [await stockOf(1), await stockOf(2)];
      const failed = results.filter(({ r }) => !r.ok).length;
      return {
        passed: failed === 0 && s1 === 10 && s2 === 5,
        summary: `${failed} of 4 transfers failed. Final stock TEE-S ${s1} / TEE-M ${s2} (expected 10 / 5: two each way).`,
        rows: results.map(({ n, label, r }) => ({ transfer: `#${n} ${label}`, outcome: r.ok ? 'done' : `error: ${errText(r.error)}` })),
      };
    },
  },
  {
    slug: 'queue', id: '07-skip-locked-queue', title: 'Work queue (SKIP LOCKED)', level: 4, kind: 'fix-the-bug',
    blurb: 'Six workers claim paid orders to ship. Each order must go to exactly one worker.',
    scenario: async (form) => {
      const m = await m07();
      const claim = form === 'raw' ? m.claimNextOrderRaw : m.claimNextOrderDrizzle;
      await pool.query("UPDATE orders SET status = 'paid' WHERE id BETWEEN 1 AND 6");
      await pool.query("DELETE FROM logs WHERE action = 'shipped'");
      const results = await Promise.all(Array.from({ length: 6 }, (_, i) => settle(claim(`worker-${i + 1}`, () => sleep(30))).then((r) => ({ worker: i + 1, r }))));
      const ids = results.flatMap(({ r }) => (r.ok && r.value !== null ? [r.value] : []));
      return {
        passed: ids.length === 6 && new Set(ids).size === 6,
        summary: `${new Set(ids).size} distinct order(s) claimed by 6 workers. Expected 6 distinct, none claimed twice.`,
        rows: results.map(({ worker, r }) => ({ worker: `worker-${worker}`, claimed: !r.ok ? `error: ${errText(r.error)}` : r.value === null ? 'nothing' : `order #${r.value}` })),
      };
    },
  },
  {
    slug: 'snapshot', id: '08-snapshot-read', title: 'Consistent report', level: 4, kind: 'fix-the-bug',
    blurb: 'An order commits while a revenue report is running. Count and sum must agree.',
    scenario: async (form) => {
      const m = await m08();
      const report = form === 'raw' ? m.paidRevenueReportRaw : m.paidRevenueReportDrizzle;
      const before = await one("SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS s FROM orders WHERE status = 'paid'");
      let insertedId: number | undefined;
      try {
        const r = await settle(
          report(async () => {
            const [res] = await pool.query<ResultSetHeader>("INSERT INTO orders (customer_id, status, total_cents) VALUES (1, 'paid', 5000)");
            insertedId = res.insertId;
          }),
        );
        const n = Number(before?.['n']);
        const s = Number(before?.['s']);
        return {
          passed: r.ok && r.value.orderCount === n && r.value.totalCents === s,
          summary: 'A $50.00 order was committed between the count and the sum. A consistent report ignores it (one snapshot).',
          rows: [
            { what: 'Before (one atomic query)', orders: n, revenue: money(s) },
            { what: 'Report', orders: r.ok ? r.value.orderCount : 'error', revenue: r.ok ? money(r.value.totalCents) : errText(r.error) },
          ],
        };
      } finally {
        if (insertedId !== undefined) await pool.query('DELETE FROM orders WHERE id = ?', [insertedId]);
      }
    },
  },
];
