import type { Hook } from '@dc/challenge-kit';
import { orders } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { RevenueReport } from './challenge';

export type { RevenueReport };

// Both reads inside one REPEATABLE READ transaction (InnoDB's default) → one snapshot.

export async function paidRevenueReportRaw(hook?: Hook): Promise<RevenueReport> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [count] = await conn.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM orders WHERE status = 'paid'");
    await hook?.();
    const [sum] = await conn.query<RowDataPacket[]>("SELECT COALESCE(SUM(total_cents), 0) AS s FROM orders WHERE status = 'paid'");
    await conn.commit();
    return { orderCount: Number(count[0]['n']), totalCents: Number(sum[0]['s']) };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function paidRevenueReportDrizzle(hook?: Hook): Promise<RevenueReport> {
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: sql<number>`COUNT(*)`.mapWith(Number) }).from(orders).where(eq(orders.status, 'paid'));
    await hook?.();
    const [{ s }] = await tx.select({ s: sql<number>`COALESCE(SUM(${orders.totalCents}), 0)`.mapWith(Number) }).from(orders).where(eq(orders.status, 'paid'));
    return { orderCount: n, totalCents: s };
  });
}
