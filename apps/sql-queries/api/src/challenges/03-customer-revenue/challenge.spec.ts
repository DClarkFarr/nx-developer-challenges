import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms('03 customer revenue', { raw: mod.customerRevenueRaw, drizzle: mod.customerRevenueDrizzle }, (fn) => {
  it('nets succeeded charges minus succeeded refunds, includes customers with nothing', async () => {
    expect(await fn()).toEqual([
      { email: 'grace@example.com', netCents: 10500 }, // order 4's failed charge ignored
      { email: 'ada@example.com', netCents: 7500 },
      { email: 'linus@example.com', netCents: 6000 }, // 9000 charge - 9000 refund + 6000
      { email: 'margaret@example.com', netCents: 0 },
    ]);
  });
});
