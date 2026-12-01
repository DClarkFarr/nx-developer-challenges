import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { customers, orders, transactions } from '@dc/db-core';
// import { and, desc, eq, sql } from 'drizzle-orm';

export type CustomerRevenue = { email: string; netCents: number };

export async function customerRevenueRaw(): Promise<CustomerRevenue[]> {
  return todo('03 customerRevenueRaw');
}

export async function customerRevenueDrizzle(): Promise<CustomerRevenue[]> {
  return todo('03 customerRevenueDrizzle');
}
