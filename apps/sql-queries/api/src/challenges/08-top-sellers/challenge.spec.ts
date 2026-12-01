import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms('08 top sellers per category', { raw: mod.topSellersRaw, drizzle: mod.topSellersDrizzle }, (fn) => {
  it('top 2 variants per category by units, ignoring cancelled orders, ties by sku', async () => {
    expect(await fn()).toEqual([
      { categoryId: 2, sku: 'TRAIL-10', unitsSold: 1, place: 1 }, // tie with TRAIL-9 → 'TRAIL-10' < 'TRAIL-9'
      { categoryId: 2, sku: 'TRAIL-9', unitsSold: 1, place: 2 },
      { categoryId: 3, sku: 'CAP-OS', unitsSold: 3, place: 1 }, // order 4 (cancelled) not counted
      { categoryId: 4, sku: 'TEE-S', unitsSold: 2, place: 1 },
      { categoryId: 4, sku: 'TEE-M', unitsSold: 1, place: 2 },
      { categoryId: 5, sku: 'HOOD-M', unitsSold: 1, place: 1 },
    ]);
  });
});
