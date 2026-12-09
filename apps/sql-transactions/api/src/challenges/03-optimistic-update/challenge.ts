import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { variants } from '@dc/db-core';
// import { and, eq, sql } from 'drizzle-orm';
// import type { ResultSetHeader } from 'mysql2/promise';

export type UpdateResult = { ok: true; version: number } | { ok: false };

export async function updatePriceRaw(_variantId: number, _newPriceCents: number, _expectedVersion: number): Promise<UpdateResult> {
  return todo('03 updatePriceRaw');
}

export async function updatePriceDrizzle(_variantId: number, _newPriceCents: number, _expectedVersion: number): Promise<UpdateResult> {
  return todo('03 updatePriceDrizzle');
}
