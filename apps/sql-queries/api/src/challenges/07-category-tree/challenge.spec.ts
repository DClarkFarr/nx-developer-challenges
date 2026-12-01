import { describeForms } from '@dc/challenge-kit/vitest';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describeForms('07 category tree', { raw: mod.categoryTreeRaw, drizzle: mod.categoryTreeDrizzle }, (fn) => {
  it('returns the root and all descendants with depth', async () => {
    expect(await fn(1)).toEqual([
      { id: 1, name: 'Apparel', depth: 0 },
      { id: 5, name: 'Hoodies', depth: 1 },
      { id: 4, name: 'T-Shirts', depth: 1 },
    ]);
  });

  it('recurses beyond one level', async () => {
    await pool.query("INSERT INTO categories (id, name, parent_id) VALUES (6, 'Zip Hoodies', 5), (7, 'Heavy Zips', 6)");
    expect((await fn(1)).map((n) => [n.name, n.depth])).toEqual([
      ['Apparel', 0], ['Hoodies', 1], ['T-Shirts', 1], ['Zip Hoodies', 2], ['Heavy Zips', 3],
    ]);
  });

  it('works from a subtree root and for unknown ids', async () => {
    expect(await fn(4)).toEqual([{ id: 4, name: 'T-Shirts', depth: 0 }]);
    expect(await fn(999)).toEqual([]);
  });
});
