import type { Hook } from '@dc/challenge-kit';
import { logs, orders } from '@dc/db-core';
import { asc, eq } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';

// ⚠️ BUGGY ON PURPOSE: select-then-update with no lock, so concurrent workers claim the same order.
// Fix both forms. Keep `await hook?.()` right after the order is selected.

export async function claimNextOrderRaw(workerId: string, hook?: Hook): Promise<number | null> {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT id FROM orders WHERE status = 'paid' ORDER BY id LIMIT 1");
  await hook?.();
  const id = rows[0]?.['id'] as number | undefined;
  if (id === undefined) return null;
  await pool.query("UPDATE orders SET status = 'shipped' WHERE id = ?", [id]);
  await pool.query("INSERT INTO logs (entity_type, entity_id, action, payload) VALUES ('order', ?, 'shipped', ?)", [id, JSON.stringify({ workerId })]);
  return id;
}

export async function claimNextOrderDrizzle(workerId: string, hook?: Hook): Promise<number | null> {
  const [row] = await db.select({ id: orders.id }).from(orders).where(eq(orders.status, 'paid')).orderBy(asc(orders.id)).limit(1);
  await hook?.();
  if (!row) return null;
  await db.update(orders).set({ status: 'shipped' }).where(eq(orders.id, row.id));
  await db.insert(logs).values({ entityType: 'order', entityId: row.id, action: 'shipped', payload: { workerId } });
  return row.id;
}
