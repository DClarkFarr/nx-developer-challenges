import type { Hook } from '@dc/challenge-kit';
import { variants } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';

// Pessimistic fix: lock the row for the whole check-then-write. (Alternative: a single
// `UPDATE … SET stock = stock - 1 WHERE id = ? AND stock >= 1` and check affectedRows.)

export async function reserveUnitRaw(variantId: number, hook?: Hook): Promise<boolean> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>('SELECT stock FROM variants WHERE id = ? FOR UPDATE', [variantId]);
    await hook?.();
    if (!rows[0] || rows[0]['stock'] < 1) {
      await conn.commit();
      return false;
    }
    await conn.query('UPDATE variants SET stock = stock - 1 WHERE id = ?', [variantId]);
    await conn.commit();
    return true;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function reserveUnitDrizzle(variantId: number, hook?: Hook): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [v] = await tx.select({ stock: variants.stock }).from(variants).where(eq(variants.id, variantId)).for('update');
    await hook?.();
    if (!v || v.stock < 1) return false;
    await tx.update(variants).set({ stock: sql`${variants.stock} - 1` }).where(eq(variants.id, variantId));
    return true;
  });
}
