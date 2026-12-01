import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';
import { pool } from '../../db';
import type { ProductFilters } from './challenge';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms('05 product search', { raw: mod.searchProductsRaw, drizzle: mod.searchProductsDrizzle }, (fn) => {
  const names = async (f: ProductFilters) => (await fn(f)).map((p) => p.name);

  it('no filters returns every product, including ones without variants', async () => {
    expect(await names({})).toEqual([
      'Classic Tee', 'Logo Hoodie', 'Trail Runner', 'Canvas Cap', 'Wool Beanie', 'Retired Sneaker', 'Mystery Box',
    ]);
  });

  it('q is a case-insensitive contains match', async () => {
    expect(await names({ q: 'tee' })).toEqual(['Classic Tee']);
    expect(await names({ q: 'RUNNER' })).toEqual(['Trail Runner']);
  });

  it('status and category combine with AND', async () => {
    expect(await names({ status: 'active' })).toEqual(['Classic Tee', 'Logo Hoodie', 'Trail Runner', 'Canvas Cap', 'Mystery Box']);
    expect(await names({ categoryId: 3 })).toEqual(['Canvas Cap', 'Wool Beanie', 'Mystery Box']);
    expect(await names({ categoryId: 3, status: 'active' })).toEqual(['Canvas Cap', 'Mystery Box']);
  });

  it('price bounds match if ANY variant is in range, without duplicate rows', async () => {
    expect(await names({ minPriceCents: 4000, maxPriceCents: 9000 })).toEqual(['Logo Hoodie', 'Trail Runner', 'Retired Sneaker']);
    expect(await names({ maxPriceCents: 1600 })).toEqual(['Classic Tee']);
  });

  it('is safe against SQL injection', async () => {
    expect(await names({ q: "'; DROP TABLE products; --" })).toEqual([]);
    const [rows] = await pool.query('SELECT COUNT(*) AS n FROM products');
    expect((rows as { n: number }[])[0].n).toBe(7);
  });
});
