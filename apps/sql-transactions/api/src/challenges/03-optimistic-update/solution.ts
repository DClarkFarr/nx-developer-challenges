import { variants } from '@dc/db-core';
import { and, eq, sql } from 'drizzle-orm';
import type { ResultSetHeader } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { UpdateResult } from './challenge';

export async function updatePriceRaw(variantId: number, newPriceCents: number, expectedVersion: number): Promise<UpdateResult> {
  const [res] = await pool.query<ResultSetHeader>(
    'UPDATE variants SET price_cents = ?, version = version + 1 WHERE id = ? AND version = ?',
    [newPriceCents, variantId, expectedVersion],
  );
  return res.affectedRows === 1 ? { ok: true, version: expectedVersion + 1 } : { ok: false };
}

export async function updatePriceDrizzle(variantId: number, newPriceCents: number, expectedVersion: number): Promise<UpdateResult> {
  const [res] = await db
    .update(variants)
    .set({ priceCents: newPriceCents, version: sql`${variants.version} + 1` })
    .where(and(eq(variants.id, variantId), eq(variants.version, expectedVersion)));
  return res.affectedRows === 1 ? { ok: true, version: expectedVersion + 1 } : { ok: false };
}
