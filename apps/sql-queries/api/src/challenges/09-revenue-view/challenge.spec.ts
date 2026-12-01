import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms(
  '09 monthly revenue view',
  {
    raw: { create: mod.createMonthlyRevenueViewRaw, read: mod.readMonthlyRevenueRaw },
    drizzle: { create: mod.createMonthlyRevenueViewDrizzle, read: mod.readMonthlyRevenueDrizzle },
  },
  ({ create, read }) => {
    it('exposes paid + shipped orders grouped by month', async () => {
      await create();
      expect(await read()).toEqual([
        { month: '2026-01', orders: 2, grossCents: 7500 },
        { month: '2026-02', orders: 2, grossCents: 16500 }, // cancelled (4) and refunded (6) excluded
      ]);
    });

    it('is idempotent and stays live as new orders arrive', async () => {
      await create();
      await create();
      await pool.query(
        "INSERT INTO orders (customer_id, status, total_cents, created_at) VALUES (4, 'paid', 1000, '2026-03-10 10:00:00')",
      );
      expect((await read()).at(-1)).toEqual({ month: '2026-03', orders: 1, grossCents: 1000 });
    });
  },
);
