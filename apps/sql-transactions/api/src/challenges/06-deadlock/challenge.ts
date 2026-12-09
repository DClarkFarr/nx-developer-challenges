import { InsufficientStockError, type Hook } from '@dc/challenge-kit';
import { variants } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';

// ⚠️ BUGGY ON PURPOSE: rows are locked in "from, then to" order, so opposite transfers deadlock.
// Fix both forms. Keep `await hook?.()` immediately after the first lock is taken.

export async function transferStockRaw(fromId: number, toId: number, qty: number, hook?: Hook): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [from] = await conn.query<RowDataPacket[]>('SELECT stock FROM variants WHERE id = ? FOR UPDATE', [fromId]);
    await hook?.();
    await conn.query<RowDataPacket[]>('SELECT stock FROM variants WHERE id = ? FOR UPDATE', [toId]);
    if (!from[0] || from[0]['stock'] < qty) throw new InsufficientStockError(fromId);
    await conn.query('UPDATE variants SET stock = stock - ? WHERE id = ?', [qty, fromId]);
    await conn.query('UPDATE variants SET stock = stock + ? WHERE id = ?', [qty, toId]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function transferStockDrizzle(fromId: number, toId: number, qty: number, hook?: Hook): Promise<void> {
  await db.transaction(async (tx) => {
    const [from] = await tx.select({ stock: variants.stock }).from(variants).where(eq(variants.id, fromId)).for('update');
    await hook?.();
    await tx.select({ stock: variants.stock }).from(variants).where(eq(variants.id, toId)).for('update');
    if (!from || from.stock < qty) throw new InsufficientStockError(fromId);
    await tx.update(variants).set({ stock: sql`${variants.stock} - ${qty}` }).where(eq(variants.id, fromId));
    await tx.update(variants).set({ stock: sql`${variants.stock} + ${qty}` }).where(eq(variants.id, toId));
  });
}
