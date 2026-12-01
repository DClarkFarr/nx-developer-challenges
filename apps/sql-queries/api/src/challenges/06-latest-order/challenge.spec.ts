import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms(
  '06 latest order per customer',
  { raw: mod.latestOrderPerCustomerRaw, drizzle: mod.latestOrderPerCustomerDrizzle },
  (fn) => {
    it('returns the newest order of each customer who has orders', async () => {
      expect(await fn()).toEqual([
        { customerId: 1, orderId: 2 },
        { customerId: 2, orderId: 4 }, // cancelled, but still the newest
        { customerId: 3, orderId: 6 },
      ]);
    });

    it('breaks created_at ties with the greater id', async () => {
      await pool.query(
        "INSERT INTO orders (id, customer_id, status, total_cents, created_at) VALUES (7, 1, 'paid', 100, '2026-01-20 10:00:00')",
      ); // same timestamp as order 2
      const rows = await fn();
      expect(rows.find((r) => r.customerId === 1)).toEqual({ customerId: 1, orderId: 7 });
    });
  },
);
