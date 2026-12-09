import { InsufficientStockError } from '@dc/challenge-kit';
import { logs, orderItems, orders, transactions, variants } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { OrderLineInput, PlacedOrder } from './challenge';

const byVariant = (items: OrderLineInput[]) => [...items].sort((a, b) => a.variantId - b.variantId);
const assertItems = (items: OrderLineInput[]) => {
  if (items.length === 0) throw new Error('An order needs at least one line');
};

export async function placeOrderRaw(customerId: number, items: OrderLineInput[]): Promise<PlacedOrder> {
  assertItems(items);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let total = 0;
    const lines: [number, number, number][] = [];
    for (const it of byVariant(items)) {
      const [rows] = await conn.query<RowDataPacket[]>('SELECT price_cents, stock FROM variants WHERE id = ? FOR UPDATE', [it.variantId]);
      const v = rows[0];
      if (!v || v.stock < it.quantity) throw new InsufficientStockError(it.variantId);
      await conn.query('UPDATE variants SET stock = stock - ? WHERE id = ?', [it.quantity, it.variantId]);
      total += v['price_cents'] * it.quantity;
      lines.push([it.variantId, it.quantity, v['price_cents']]);
    }
    const [order] = await conn.query<ResultSetHeader>("INSERT INTO orders (customer_id, status, total_cents) VALUES (?, 'paid', ?)", [customerId, total]);
    const orderId = order.insertId;
    await conn.query('INSERT INTO order_items (order_id, variant_id, quantity, unit_price_cents) VALUES ?', [lines.map(([v, q, p]) => [orderId, v, q, p])]);
    await conn.query("INSERT INTO transactions (order_id, type, amount_cents, status) VALUES (?, 'charge', ?, 'succeeded')", [orderId, total]);
    await conn.query("INSERT INTO logs (entity_type, entity_id, action, payload) VALUES ('order', ?, 'placed', ?)", [orderId, JSON.stringify({ customerId, totalCents: total })]);
    await conn.commit();
    return { orderId, totalCents: total };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function placeOrderDrizzle(customerId: number, items: OrderLineInput[]): Promise<PlacedOrder> {
  assertItems(items);
  return db.transaction(async (tx) => {
    let total = 0;
    const lines: { variantId: number; quantity: number; unitPriceCents: number }[] = [];
    for (const it of byVariant(items)) {
      const [v] = await tx
        .select({ priceCents: variants.priceCents, stock: variants.stock })
        .from(variants)
        .where(eq(variants.id, it.variantId))
        .for('update');
      if (!v || v.stock < it.quantity) throw new InsufficientStockError(it.variantId);
      await tx.update(variants).set({ stock: sql`${variants.stock} - ${it.quantity}` }).where(eq(variants.id, it.variantId));
      total += v.priceCents * it.quantity;
      lines.push({ variantId: it.variantId, quantity: it.quantity, unitPriceCents: v.priceCents });
    }
    const [order] = await tx.insert(orders).values({ customerId, status: 'paid', totalCents: total });
    const orderId = order.insertId;
    await tx.insert(orderItems).values(lines.map((l) => ({ orderId, ...l })));
    await tx.insert(transactions).values({ orderId, type: 'charge', amountCents: total, status: 'succeeded' });
    await tx.insert(logs).values({ entityType: 'order', entityId: orderId, action: 'placed', payload: { customerId, totalCents: total } });
    return { orderId, totalCents: total };
  });
}
