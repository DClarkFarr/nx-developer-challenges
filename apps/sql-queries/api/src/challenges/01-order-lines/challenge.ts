import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { customers, orderItems, orders, variants } from '@dc/db-core';
// import { eq } from 'drizzle-orm';

export type OrderLine = { orderId: number; email: string; sku: string; quantity: number };

/** Raw SQL form: use `pool.query(...)` from ../../db */
export async function orderLinesRaw(): Promise<OrderLine[]> {
  return todo('01 orderLinesRaw');
}

/** Drizzle form: use `db.select(...).from(...).innerJoin(...)` */
export async function orderLinesDrizzle(): Promise<OrderLine[]> {
  return todo('01 orderLinesDrizzle');
}
