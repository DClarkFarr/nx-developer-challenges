import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms('08 snapshot read', { raw: mod.paidRevenueReportRaw, drizzle: mod.paidRevenueReportDrizzle }, (report) => {
  it('counts and sums the paid orders (6 × $15)', async () => {
    expect(await report()).toEqual({ orderCount: 6, totalCents: 9000 });
  });

  it('ignores an order committed between the two reads (one consistent snapshot)', async () => {
    const hook = async () => {
      // another connection commits a new paid order mid-report
      await pool.query("INSERT INTO orders (id, customer_id, status, total_cents, created_at) VALUES (99, 1, 'paid', 5000, '2026-02-01 10:00:00')");
    };
    expect(await report(hook)).toEqual({ orderCount: 6, totalCents: 9000 });
    expect(await report()).toEqual({ orderCount: 7, totalCents: 14000 }); // a later report does see it
  });
});
