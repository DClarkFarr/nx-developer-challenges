import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { orderItems, orders, products, variants } from '@dc/db-core';
// import { and, eq, lte, ne, sql } from 'drizzle-orm';

export type TopSeller = { categoryId: number; sku: string; unitsSold: number; place: number };

export async function topSellersRaw(): Promise<TopSeller[]> {
  return todo('08 topSellersRaw');
}

export async function topSellersDrizzle(): Promise<TopSeller[]> {
  return todo('08 topSellersDrizzle');
}
