import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms('01 paid order lines', { raw: mod.orderLinesRaw, drizzle: mod.orderLinesDrizzle }, (fn) => {
  it('returns one row per line of paid orders, sorted by order id then sku', async () => {
    expect(await fn()).toEqual([
      { orderId: 1, email: 'ada@example.com', sku: 'TEE-S', quantity: 2 },
      { orderId: 3, email: 'grace@example.com', sku: 'TEE-M', quantity: 1 },
      { orderId: 3, email: 'grace@example.com', sku: 'TRAIL-9', quantity: 1 },
      { orderId: 5, email: 'linus@example.com', sku: 'CAP-OS', quantity: 3 },
    ]);
  });
});
