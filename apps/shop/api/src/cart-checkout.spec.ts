import type { RowDataPacket } from 'mysql2/promise';
import { describe, expect, it } from 'vitest';
import { pool } from './db';
import { addItem, getCart, removeItem, setQuantity } from './services/cart';
import { listProducts } from './services/catalog';
import { checkout } from './services/checkout';

// Seed (test profile): variants 1 TEE-S $15 stock 10 · 2 TEE-M $15 stock 5 · 3 HOOD-M $45 stock 3 · 4 TRAIL-9 $90 stock 2
const one = async (sql: string, params: unknown[] = []) => {
  const [rows] = await pool.query<RowDataPacket[]>(sql, params);
  return rows[0];
};
const stock = async (id: number) => Number((await one('SELECT stock FROM variants WHERE id = ?', [id])).stock);
const count = async (table: string) => Number((await one(`SELECT COUNT(*) AS n FROM ${table}`)).n);

describe('cart', () => {
  it('adds, increments, sets and removes items; totals are computed', async () => {
    await addItem(1, 1, 2);
    await addItem(1, 1, 1); // increments the same line
    let cart = await addItem(1, 3, 1);
    expect(cart.items.map((i) => [i.sku, i.quantity])).toEqual([['TEE-S', 3], ['HOOD-M', 1]]);
    expect(cart.totalCents).toBe(3 * 1500 + 4500);
    cart = await setQuantity(1, 1, 1);
    expect(cart.totalCents).toBe(1500 + 4500);
    cart = await removeItem(1, 3);
    expect(cart.items).toHaveLength(1);
    await expect(setQuantity(1, 4, 2)).rejects.toMatchObject({ code: 'not_in_cart' });
    await expect(addItem(1, 1, 0)).rejects.toMatchObject({ code: 'invalid_quantity' });
    await expect(addItem(1, 999, 1)).rejects.toMatchObject({ code: 'variant_not_found' });
  });

  it('carts are per customer', async () => {
    await addItem(1, 1, 1);
    expect((await getCart(2)).items).toEqual([]);
  });
});

describe('catalog', () => {
  it('paginates active products with a keyset cursor', async () => {
    const first = await listProducts({ limit: 2 });
    expect(first.items.map((p) => p.id)).toEqual([1, 2]);
    expect(first.nextCursor).toBe(2);
    const second = await listProducts({ limit: 2, cursor: first.nextCursor });
    expect(second.items.map((p) => p.id)).toEqual([3]);
    expect(second.nextCursor).toBeNull();
    expect(first.items[0]).toMatchObject({ name: 'Classic Tee', minPriceCents: 1500, inStock: 15 });
  });
});

describe('checkout', () => {
  it('turns the cart into a paid order: stock down, cart emptied, charge + log recorded', async () => {
    await addItem(1, 1, 2);
    await addItem(1, 3, 1);
    const { order, replayed } = await checkout(1);
    expect(replayed).toBe(false);
    expect(order).toMatchObject({ status: 'paid', totalCents: 2 * 1500 + 4500 });
    expect(order.items.map((i) => [i.sku, i.quantity, i.unitPriceCents])).toEqual([['TEE-S', 2, 1500], ['HOOD-M', 1, 4500]]);
    expect(await stock(1)).toBe(8);
    expect(await stock(3)).toBe(2);
    expect((await getCart(1)).items).toEqual([]);
    expect(await one('SELECT type, amount_cents AS a, status FROM transactions WHERE order_id = ?', [order.id]))
      .toMatchObject({ type: 'charge', a: 7500, status: 'succeeded' });
    expect(await count('logs')).toBe(1);
  });

  it('rolls EVERYTHING back when one line is out of stock', async () => {
    await addItem(1, 1, 2); // fine
    await addItem(1, 4, 3); // only 2 TRAIL-9 in stock
    await expect(checkout(1)).rejects.toMatchObject({ status: 409, code: 'insufficient_stock' });
    expect(await stock(1)).toBe(10); // the earlier, valid line was not kept
    expect(await count('orders')).toBe(0);
    expect(await count('transactions')).toBe(0);
    expect((await getCart(1)).items).toHaveLength(2); // cart untouched so the user can fix it
  });

  it('rolls back when the card is declined', async () => {
    await addItem(1, 1, 1);
    await expect(checkout(1, { cardNumber: '4000 0000 0000 0002' })).rejects.toMatchObject({ status: 402, code: 'payment_declined' });
    expect(await stock(1)).toBe(10);
    expect(await count('orders')).toBe(0);
    expect((await getCart(1)).items).toHaveLength(1);
  });

  it('refuses an empty cart', async () => {
    await expect(checkout(1)).rejects.toMatchObject({ status: 400, code: 'empty_cart' });
  });

  it('is idempotent per Idempotency-Key: a retry returns the same order and does not charge twice', async () => {
    await addItem(1, 1, 1);
    const first = await checkout(1, { idempotencyKey: 'key-1' });
    const retry = await checkout(1, { idempotencyKey: 'key-1' });
    expect(retry.replayed).toBe(true);
    expect(retry.order.id).toBe(first.order.id);
    expect(await count('orders')).toBe(1);
    expect(await stock(1)).toBe(9);
    await expect(checkout(2, { idempotencyKey: 'key-1' })).rejects.toMatchObject({ status: 409, code: 'idempotency_key_reused' });
  });

  it('never oversells: two shoppers racing for the last 2 pairs → exactly one wins', async () => {
    await addItem(1, 4, 2);
    await addItem(2, 4, 2);
    const results = await Promise.allSettled([checkout(1), checkout(2)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const loser = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(loser.reason).toMatchObject({ code: 'insufficient_stock' });
    expect(await stock(4)).toBe(0);
    expect(await count('orders')).toBe(1);
  });
});
