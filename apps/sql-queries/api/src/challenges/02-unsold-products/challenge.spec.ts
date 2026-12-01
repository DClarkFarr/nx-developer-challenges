import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms('02 unsold products', { raw: mod.unsoldProductsRaw, drizzle: mod.unsoldProductsDrizzle }, (fn) => {
  it('returns products with no variants or no ordered variants, not partially-sold ones', async () => {
    expect(await fn()).toEqual([
      { id: 5, name: 'Wool Beanie' },
      { id: 6, name: 'Retired Sneaker' },
      { id: 7, name: 'Mystery Box' },
    ]);
  });
});
