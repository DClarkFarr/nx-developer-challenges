import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';
import { pool } from '../../db';
import type { Page } from './challenge';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms(
  '04 keyset pagination',
  { raw: mod.listVariantsPageRaw, drizzle: mod.listVariantsPageDrizzle },
  (fn) => {
    it('walks every variant in id order, 4 per page', async () => {
      const seen: number[] = [];
      let cursor: number | null = null;
      for (let guard = 0; guard < 20; guard++) {
        const page: Page = await fn({ limit: 4, cursor });
        expect(page.items.length).toBeLessThanOrEqual(4);
        seen.push(...page.items.map((i) => i.id));
        cursor = page.nextCursor;
        if (cursor === null) break;
      }
      expect(cursor).toBeNull();
      expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });

    it('returns price and sku with each item', async () => {
      const page = await fn({ limit: 2, cursor: null });
      expect(page.items).toEqual([
        { id: 1, sku: 'TEE-S', priceCents: 1500 },
        { id: 2, sku: 'TEE-M', priceCents: 1500 },
      ]);
      expect(page.nextCursor).toBe(2);
    });

    it('last page has no cursor even when total is an exact multiple of limit', async () => {
      const first = await fn({ limit: 5, cursor: null });
      expect(first.nextCursor).toBe(5);
      const second = await fn({ limit: 5, cursor: first.nextCursor });
      expect(second.items.map((i) => i.id)).toEqual([6, 7, 8, 9, 10]);
      expect(second.nextCursor).toBeNull();
      expect((await fn({ limit: 10, cursor: null })).nextCursor).toBeNull();
    });

    it('is stable when a row disappears between pages (no OFFSET)', async () => {
      const first = await fn({ limit: 4, cursor: null });
      await pool.query('DELETE FROM variants WHERE id = 3'); // TEE-L has no order lines
      const second = await fn({ limit: 4, cursor: first.nextCursor });
      expect(second.items.map((i) => i.id)).toEqual([5, 6, 7, 8]);
    });
  },
);
