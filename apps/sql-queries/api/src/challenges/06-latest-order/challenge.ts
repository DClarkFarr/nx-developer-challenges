import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { orders } from '@dc/db-core';
// import { eq, sql } from 'drizzle-orm';

export type LatestOrder = { customerId: number; orderId: number };

export async function latestOrderPerCustomerRaw(): Promise<LatestOrder[]> {
  return todo('06 latestOrderPerCustomerRaw');
}

export async function latestOrderPerCustomerDrizzle(): Promise<LatestOrder[]> {
  return todo('06 latestOrderPerCustomerDrizzle');
}
