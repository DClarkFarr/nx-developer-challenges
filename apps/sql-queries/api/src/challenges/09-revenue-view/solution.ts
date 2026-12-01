import { sql } from 'drizzle-orm';
import { db, pool } from '../../db';

export { readMonthlyRevenueDrizzle, readMonthlyRevenueRaw } from './challenge';
export type { MonthlyRevenue } from './challenge';

const VIEW_SQL = `
  CREATE OR REPLACE VIEW v_monthly_revenue AS
  SELECT DATE_FORMAT(created_at, '%Y-%m') AS month,
         COUNT(*) AS orders,
         SUM(total_cents) AS gross_cents
    FROM orders
   WHERE status IN ('paid', 'shipped')
   GROUP BY DATE_FORMAT(created_at, '%Y-%m')`;

export async function createMonthlyRevenueViewRaw(): Promise<void> {
  await pool.query(VIEW_SQL);
}

export async function createMonthlyRevenueViewDrizzle(): Promise<void> {
  await db.execute(sql.raw(VIEW_SQL));
}
