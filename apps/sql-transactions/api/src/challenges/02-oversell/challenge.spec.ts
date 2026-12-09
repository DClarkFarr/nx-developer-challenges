import { describeForms } from '@dc/challenge-kit/vitest';
import type { RowDataPacket } from 'mysql2/promise';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const stock = async (id: number) => {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT stock FROM variants WHERE id = ?', [id]);
  return Number(rows[0]['stock']);
};

describeForms('02 oversell', { raw: mod.reserveUnitRaw, drizzle: mod.reserveUnitDrizzle }, (reserveUnit) => {
  it('reserves one unit at a time and reports sold out', async () => {
    expect(await reserveUnit(4)).toBe(true); // TRAIL-9 has 2
    expect(await reserveUnit(4)).toBe(true);
    expect(await reserveUnit(4)).toBe(false);
    expect(await stock(4)).toBe(0);
  });

  it('returns false for an unknown variant', async () => {
    expect(await reserveUnit(999)).toBe(false);
  });

  it('never oversells under 8 concurrent buyers for 2 units', async () => {
    const hook = () => sleep(30); // widens the window between the check and the write
    const results = await Promise.all(Array.from({ length: 8 }, () => reserveUnit(4, hook)));
    expect(results.filter(Boolean)).toHaveLength(2);
    expect(await stock(4)).toBe(0);
  });
});
