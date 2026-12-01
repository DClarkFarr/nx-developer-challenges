import { cartItems, carts, logs, orderItems, orders, products, transactions, variants } from '@dc/db-core';
import { and, desc, eq, inArray, type SQL } from 'drizzle-orm';
import { db } from '../db';
import { HttpError, isDuplicateKey } from '../errors';

export type OrderView = {
  id: number; status: string; totalCents: number; createdAt: string;
  items: { variantId: number; sku: string; productName: string; quantity: number; unitPriceCents: number }[];
};

/** Mock payment gateway. 4000 0000 0000 0002 is always declined; anything else succeeds. */
async function chargeCard(cardNumber: string | undefined, _amountCents: number) {
  const digits = (cardNumber ?? '4242424242424242').replace(/\D/g, '');
  if (digits.startsWith('4000000000000002')) throw new HttpError(402, 'payment_declined', 'Your card was declined');
}

async function loadOrders(where: SQL, limit = 50): Promise<OrderView[]> {
  const rows = await db.select().from(orders).where(where).orderBy(desc(orders.id)).limit(limit);
  if (rows.length === 0) return [];
  const lines = await db
    .select({
      orderId: orderItems.orderId, variantId: orderItems.variantId, sku: variants.sku, productName: products.name,
      quantity: orderItems.quantity, unitPriceCents: orderItems.unitPriceCents,
    })
    .from(orderItems)
    .innerJoin(variants, eq(variants.id, orderItems.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .where(inArray(orderItems.orderId, rows.map((r) => r.id)))
    .orderBy(orderItems.id);
  return rows.map((o) => ({
    id: o.id, status: o.status, totalCents: o.totalCents, createdAt: o.createdAt,
    items: lines.filter((l) => l.orderId === o.id).map(({ orderId: _o, ...rest }) => rest),
  }));
}

export const listOrders = (customerId: number) => loadOrders(eq(orders.customerId, customerId));

export async function getOrder(customerId: number, orderId: number): Promise<OrderView> {
  const [o] = await loadOrders(and(eq(orders.id, orderId), eq(orders.customerId, customerId))!);
  if (!o) throw new HttpError(404, 'not_found', 'Order not found');
  return o;
}

async function replay(customerId: number, key: string) {
  const [t] = await db.select({ orderId: transactions.orderId }).from(transactions).where(eq(transactions.idempotencyKey, key));
  if (!t) return null;
  const [o] = await db.select({ customerId: orders.customerId }).from(orders).where(eq(orders.id, t.orderId));
  if (!o || o.customerId !== customerId) throw new HttpError(409, 'idempotency_key_reused', 'That idempotency key belongs to another order');
  return { order: await getOrder(customerId, t.orderId), replayed: true };
}

/**
 * Turns the customer's cart into a paid order in ONE database transaction:
 *   lock variant rows (FOR UPDATE, in id order → no deadlocks) → verify stock → decrement stock →
 *   charge → insert order + items + transaction + log → empty the cart.
 * Any failure (out of stock, declined card, crash) rolls everything back, so there is never a partial order.
 * With an Idempotency-Key, retrying a request returns the original order instead of charging twice.
 */
export async function checkout(customerId: number, opts: { idempotencyKey?: string; cardNumber?: string } = {}) {
  const key = opts.idempotencyKey?.slice(0, 64);
  if (key) {
    const existing = await replay(customerId, key);
    if (existing) return existing;
  }

  try {
    const orderId = await db.transaction(async (tx) => {
      const [cart] = await tx.select({ id: carts.id }).from(carts).where(eq(carts.customerId, customerId));
      const lines = cart
        ? await tx.select({ variantId: cartItems.variantId, quantity: cartItems.quantity })
            .from(cartItems).where(eq(cartItems.cartId, cart.id)).orderBy(cartItems.variantId)
        : [];
      if (lines.length === 0) throw new HttpError(400, 'empty_cart', 'Your cart is empty');

      let total = 0;
      const priced: { variantId: number; quantity: number; unitPriceCents: number }[] = [];
      for (const line of lines) {
        const [v] = await tx
          .select({ sku: variants.sku, priceCents: variants.priceCents, stock: variants.stock })
          .from(variants).where(eq(variants.id, line.variantId)).for('update');
        if (!v || v.stock < line.quantity) {
          throw new HttpError(409, 'insufficient_stock', `Not enough stock for ${v?.sku ?? `variant ${line.variantId}`}`);
        }
        await tx.update(variants).set({ stock: v.stock - line.quantity }).where(eq(variants.id, line.variantId));
        total += v.priceCents * line.quantity;
        priced.push({ ...line, unitPriceCents: v.priceCents });
      }

      await chargeCard(opts.cardNumber, total);

      const [res] = await tx.insert(orders).values({ customerId, status: 'paid', totalCents: total });
      const id = res.insertId;
      await tx.insert(orderItems).values(priced.map((p) => ({ orderId: id, ...p })));
      await tx.insert(transactions).values({ orderId: id, type: 'charge', amountCents: total, status: 'succeeded', idempotencyKey: key ?? null });
      await tx.insert(logs).values({ entityType: 'order', entityId: id, action: 'placed', payload: { customerId, totalCents: total } });
      await tx.delete(cartItems).where(eq(cartItems.cartId, cart!.id));
      return id;
    });
    return { order: await getOrder(customerId, orderId), replayed: false };
  } catch (e) {
    // Two requests with the same key raced; the loser hits the unique index and rolls back → return the winner's order.
    if (key && isDuplicateKey(e)) {
      const existing = await replay(customerId, key);
      if (existing) return existing;
    }
    throw e;
  }
}
