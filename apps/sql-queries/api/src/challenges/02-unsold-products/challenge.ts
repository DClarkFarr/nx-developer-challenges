import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { orderItems, products, variants } from '@dc/db-core';
// import { eq, notExists, sql } from 'drizzle-orm';

export type UnsoldProduct = { id: number; name: string };

export async function unsoldProductsRaw(): Promise<UnsoldProduct[]> {
  return todo('02 unsoldProductsRaw');
}

export async function unsoldProductsDrizzle(): Promise<UnsoldProduct[]> {
  return todo('02 unsoldProductsDrizzle');
}
