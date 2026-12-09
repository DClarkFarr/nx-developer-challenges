import type { Hook } from '@dc/challenge-kit';
import { db, pool } from '../../db';
import { variants } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';

// ⚠️ BUGGY ON PURPOSE. These read the stock, then write, with nothing stopping two callers interleaving.
// Fix BOTH forms so stock can never go below zero. Keep the `await hook?.()` between the read and the write.

export async function reserveUnitRaw(variantId: number, hook?: Hook): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT stock FROM variants WHERE id = ?', [variantId]);
  await hook?.();
  if (!rows[0] || rows[0]['stock'] < 1) return false;
  await pool.query('UPDATE variants SET stock = stock - 1 WHERE id = ?', [variantId]);
  return true;
}

export async function reserveUnitDrizzle(variantId: number, hook?: Hook): Promise<boolean> {
  const [v] = await db.select({ stock: variants.stock }).from(variants).where(eq(variants.id, variantId));
  await hook?.();
  if (!v || v.stock < 1) return false;
  await db.update(variants).set({ stock: sql`${variants.stock} - 1` }).where(eq(variants.id, variantId));
  return true;
}
