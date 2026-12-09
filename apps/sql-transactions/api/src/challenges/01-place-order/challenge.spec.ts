import { InsufficientStockError } from '@dc/challenge-kit';
import { describeForms } from '@dc/challenge-kit/vitest';
import type { RowDataPacket } from 'mysql2/promise';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

const one = async (sql: string, params: unknown[] = []) => {
  const [rows] = await pool.query<RowDataPacket[]>(sql, params);
  return rows[0];
};
const count = async (table: string) => Number((await one(`SELECT COUNT(*) AS n FROM ${table}`)).n);
const stock = async (id: number) => Number((await one('SELECT stock FROM variants WHERE id = ?', [id])).stock);
const snapshot = async () => ({
  orders: await count('orders'), items: await count('order_items'), tx: await count('transactions'), logs: await count('logs'),
});

describeForms('01 place order', { raw: mod.placeOrderRaw, drizzle: mod.placeOrderDrizzle }, (placeOrder) => {
  it('creates order, items, charge and log, and decrements stock', async () => {
    const before = await snapshot();
    const result = await placeOrder(3, [{ variantId: 3, quantity: 1 }, { variantId: 1, quantity: 2 }]);
    expect(result.totalCents).toBe(4500 + 2 * 1500);

    expect(await one('SELECT customer_id AS c, status, total_cents AS t FROM orders WHERE id = ?', [result.orderId]))
      .toMatchObject({ c: 3, status: 'paid', t: 7500 });
    expect(await snapshot()).toEqual({ orders: before.orders + 1, items: before.items + 2, tx: before.tx + 1, logs: before.logs + 1 });
    expect(await one('SELECT amount_cents AS a, type, status FROM transactions WHERE order_id = ?', [result.orderId]))
      .toMatchObject({ a: 7500, type: 'charge', status: 'succeeded' });
    expect(await stock(1)).toBe(8);
    expect(await stock(3)).toBe(2);
  });

  it('snapshots the unit price on each order line', async () => {
    const { orderId } = await placeOrder(1, [{ variantId: 4, quantity: 1 }]);
    expect(await one('SELECT unit_price_cents AS p, quantity AS q FROM order_items WHERE order_id = ?', [orderId])).toMatchObject({ p: 9000, q: 1 });
  });

  it('rolls EVERYTHING back when a later line is out of stock', async () => {
    const before = await snapshot();
    // line 1 is fine and is processed (and decremented) first; line 2 wants 5 but only 2 TRAIL-9 exist
    await expect(placeOrder(1, [{ variantId: 1, quantity: 1 }, { variantId: 4, quantity: 5 }])).rejects.toBeInstanceOf(InsufficientStockError);
    expect(await stock(1)).toBe(10);
    expect(await stock(4)).toBe(2);
    expect(await snapshot()).toEqual(before);
  });

  it('rejects unknown variants and empty orders without side effects', async () => {
    const before = await snapshot();
    await expect(placeOrder(1, [{ variantId: 999, quantity: 1 }])).rejects.toBeInstanceOf(InsufficientStockError);
    await expect(placeOrder(1, [])).rejects.toThrow();
    expect(await snapshot()).toEqual(before);
  });
});
