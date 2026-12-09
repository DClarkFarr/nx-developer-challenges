import { todo } from '@dc/challenge-kit';
// import { InsufficientStockError } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { logs, orderItems, orders, transactions, variants } from '@dc/db-core';
// import { eq, sql } from 'drizzle-orm';

export type OrderLineInput = { variantId: number; quantity: number };
export type PlacedOrder = { orderId: number; totalCents: number };

/** Raw SQL form: `const conn = await pool.getConnection(); await conn.beginTransaction(); …` */
export async function placeOrderRaw(_customerId: number, _items: OrderLineInput[]): Promise<PlacedOrder> {
  return todo('01 placeOrderRaw');
}

/** Drizzle form: `db.transaction(async (tx) => { … })` */
export async function placeOrderDrizzle(_customerId: number, _items: OrderLineInput[]): Promise<PlacedOrder> {
  return todo('01 placeOrderDrizzle');
}
