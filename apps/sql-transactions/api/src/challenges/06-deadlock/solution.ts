import { InsufficientStockError, type Hook } from '@dc/challenge-kit';
import { variants } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';

// Fix: lock both rows in ascending id order, whatever the direction of the transfer.

export async function transferStockRaw(fromId: number, toId: number, qty: number, hook?: Hook): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const stocks = new Map<number, number | undefined>();
    const order = [fromId, toId].sort((a, b) => a - b);
    for (const [i, id] of order.entries()) {
      const [rows] = await conn.query<RowDataPacket[]>('SELECT stock FROM variants WHERE id = ? FOR UPDATE', [id]);
      stocks.set(id, rows[0]?.['stock']);
      if (i === 0) await hook?.();
    }
    const fromStock = stocks.get(fromId);
    if (fromStock === undefined || stocks.get(toId) === undefined) throw new Error('Unknown variant');
    if (fromStock < qty) throw new InsufficientStockError(fromId);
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
    const stocks = new Map<number, number | undefined>();
    const order = [fromId, toId].sort((a, b) => a - b);
    for (const [i, id] of order.entries()) {
      const [row] = await tx.select({ stock: variants.stock }).from(variants).where(eq(variants.id, id)).for('update');
      stocks.set(id, row?.stock);
      if (i === 0) await hook?.();
    }
    const fromStock = stocks.get(fromId);
    if (fromStock === undefined || stocks.get(toId) === undefined) throw new Error('Unknown variant');
    if (fromStock < qty) throw new InsufficientStockError(fromId);
    await tx.update(variants).set({ stock: sql`${variants.stock} - ${qty}` }).where(eq(variants.id, fromId));
    await tx.update(variants).set({ stock: sql`${variants.stock} + ${qty}` }).where(eq(variants.id, toId));
  });
}
