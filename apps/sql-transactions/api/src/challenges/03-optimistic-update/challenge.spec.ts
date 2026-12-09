import { describeForms } from '@dc/challenge-kit/vitest';
import type { RowDataPacket } from 'mysql2/promise';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');
const row = async (id: number) => {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT price_cents AS p, version AS v FROM variants WHERE id = ?', [id]);
  return rows[0];
};

describeForms('03 optimistic update', { raw: mod.updatePriceRaw, drizzle: mod.updatePriceDrizzle }, (updatePrice) => {
  it('applies the update when the version matches and bumps the version', async () => {
    expect(await updatePrice(1, 1700, 0)).toEqual({ ok: true, version: 1 });
    expect(await row(1)).toMatchObject({ p: 1700, v: 1 });
    expect(await updatePrice(1, 1800, 1)).toEqual({ ok: true, version: 2 });
  });

  it('refuses a stale version and leaves the row untouched', async () => {
    await updatePrice(1, 1700, 0);
    expect(await updatePrice(1, 9999, 0)).toEqual({ ok: false }); // second writer still holds version 0
    expect(await row(1)).toMatchObject({ p: 1700, v: 1 });
  });

  it('reports ok:false for an unknown variant', async () => {
    expect(await updatePrice(999, 100, 0)).toEqual({ ok: false });
  });

  it('exactly one of two concurrent writers with the same version wins', async () => {
    const results = await Promise.all([updatePrice(2, 1700, 0), updatePrice(2, 1900, 0)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await row(2)).v).toBe(1);
  });
});
