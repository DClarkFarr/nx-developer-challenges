import type { Hook } from '@dc/challenge-kit';
import { orders } from '@dc/db-core';
import { eq, sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';

// ⚠️ BUGGY ON PURPOSE: two autocommit queries; a write can land between them.
// Fix both forms so count and sum come from one snapshot. Keep `await hook?.()` between the two reads.

export type RevenueReport = { orderCount: number; totalCents: number };

export async function paidRevenueReportRaw(hook?: Hook): Promise<RevenueReport> {
  const [count] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM orders WHERE status = 'paid'");
  await hook?.();
  const [sum] = await pool.query<RowDataPacket[]>("SELECT COALESCE(SUM(total_cents), 0) AS s FROM orders WHERE status = 'paid'");
  return { orderCount: Number(count[0]['n']), totalCents: Number(sum[0]['s']) };
}

export async function paidRevenueReportDrizzle(hook?: Hook): Promise<RevenueReport> {
  const [{ n }] = await db.select({ n: sql<number>`COUNT(*)`.mapWith(Number) }).from(orders).where(eq(orders.status, 'paid'));
  await hook?.();
  const [{ s }] = await db.select({ s: sql<number>`COALESCE(SUM(${orders.totalCents}), 0)`.mapWith(Number) }).from(orders).where(eq(orders.status, 'paid'));
  return { orderCount: n, totalCents: s };
}
