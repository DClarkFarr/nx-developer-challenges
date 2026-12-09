import { describeForms } from '@dc/challenge-kit/vitest';
import type { RowDataPacket } from 'mysql2/promise';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');
const rows = async () => {
  const [r] = await pool.query<RowDataPacket[]>(
    'SELECT day, variant_id AS variantId, units_sold AS unitsSold, revenue_cents AS revenueCents FROM daily_variant_stats ORDER BY day, variant_id',
  );
  return r;
};

describeForms('04 upsert', { raw: mod.recordSaleRaw, drizzle: mod.recordSaleDrizzle }, (recordSale) => {
  it('inserts the first sale for a day+variant', async () => {
    await recordSale({ day: '2026-03-01', variantId: 1, units: 2, revenueCents: 3000 });
    expect(await rows()).toEqual([{ day: '2026-03-01', variantId: 1, unitsSold: 2, revenueCents: 3000 }]);
  });

  it('accumulates into the same row instead of duplicating or replacing', async () => {
    await recordSale({ day: '2026-03-01', variantId: 1, units: 2, revenueCents: 3000 });
    await recordSale({ day: '2026-03-01', variantId: 1, units: 1, revenueCents: 1500 });
    expect(await rows()).toEqual([{ day: '2026-03-01', variantId: 1, unitsSold: 3, revenueCents: 4500 }]);
  });

  it('keeps separate rows per day and per variant', async () => {
    await recordSale({ day: '2026-03-01', variantId: 1, units: 1, revenueCents: 1500 });
    await recordSale({ day: '2026-03-02', variantId: 1, units: 1, revenueCents: 1500 });
    await recordSale({ day: '2026-03-01', variantId: 2, units: 1, revenueCents: 1500 });
    expect(await rows()).toHaveLength(3);
  });

  it('stays correct under 5 concurrent calls', async () => {
    await Promise.all(Array.from({ length: 5 }, () => recordSale({ day: '2026-03-05', variantId: 3, units: 1, revenueCents: 4500 })));
    expect(await rows()).toEqual([{ day: '2026-03-05', variantId: 3, unitsSold: 5, revenueCents: 22500 }]);
  });
});
