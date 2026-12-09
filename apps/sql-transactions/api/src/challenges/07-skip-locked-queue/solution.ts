import type { Hook } from '@dc/challenge-kit';
import { logs, orders } from '@dc/db-core';
import { asc, eq } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';

export async function claimNextOrderRaw(workerId: string, hook?: Hook): Promise<number | null> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM orders WHERE status = 'paid' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED",
    );
    await hook?.();
    const id = rows[0]?.['id'] as number | undefined;
    if (id === undefined) {
      await conn.commit();
      return null;
    }
    await conn.query("UPDATE orders SET status = 'shipped' WHERE id = ?", [id]);
    await conn.query("INSERT INTO logs (entity_type, entity_id, action, payload) VALUES ('order', ?, 'shipped', ?)", [id, JSON.stringify({ workerId })]);
    await conn.commit();
    return id;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function claimNextOrderDrizzle(workerId: string, hook?: Hook): Promise<number | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.status, 'paid'))
      .orderBy(asc(orders.id))
      .limit(1)
      .for('update', { skipLocked: true });
    await hook?.();
    if (!row) return null;
    await tx.update(orders).set({ status: 'shipped' }).where(eq(orders.id, row.id));
    await tx.insert(logs).values({ entityType: 'order', entityId: row.id, action: 'shipped', payload: { workerId } });
    return row.id;
  });
}
