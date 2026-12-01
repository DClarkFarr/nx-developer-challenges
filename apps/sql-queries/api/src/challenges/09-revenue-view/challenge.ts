import { todo } from '@dc/challenge-kit';
import { int, mysqlView, varchar } from 'drizzle-orm/mysql-core';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
// import { sql } from 'drizzle-orm';

export type MonthlyRevenue = { month: string; orders: number; grossCents: number };

/** TODO: CREATE OR REPLACE VIEW v_monthly_revenue … (use `pool.query`). */
export async function createMonthlyRevenueViewRaw(): Promise<void> {
  return todo('09 createMonthlyRevenueViewRaw');
}

/** TODO: same DDL, executed through Drizzle (`db.execute(sql\`…\`)`). */
export async function createMonthlyRevenueViewDrizzle(): Promise<void> {
  return todo('09 createMonthlyRevenueViewDrizzle');
}

// ---- provided: reading the view (not part of the challenge) ----------------------------------------
const monthlyRevenueView = mysqlView('v_monthly_revenue', {
  month: varchar('month', { length: 7 }),
  orders: int('orders'),
  grossCents: int('gross_cents'),
}).existing();

export async function readMonthlyRevenueRaw(): Promise<MonthlyRevenue[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT month, orders, gross_cents AS grossCents FROM v_monthly_revenue ORDER BY month',
  );
  return rows.map((r) => ({ month: String(r['month']), orders: Number(r['orders']), grossCents: Number(r['grossCents']) }));
}

export async function readMonthlyRevenueDrizzle(): Promise<MonthlyRevenue[]> {
  const rows = await db.select().from(monthlyRevenueView).orderBy(monthlyRevenueView.month);
  return rows.map((r) => ({ month: String(r.month), orders: Number(r.orders), grossCents: Number(r.grossCents) }));
}
