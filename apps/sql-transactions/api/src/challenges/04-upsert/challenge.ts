import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { dailyVariantStats } from '@dc/db-core';
// import { sql } from 'drizzle-orm';

export type Sale = { day: string; variantId: number; units: number; revenueCents: number };

export async function recordSaleRaw(_sale: Sale): Promise<void> {
  return todo('04 recordSaleRaw');
}

export async function recordSaleDrizzle(_sale: Sale): Promise<void> {
  return todo('04 recordSaleDrizzle');
}
