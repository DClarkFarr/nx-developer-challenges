import { InsufficientStockError } from '@dc/challenge-kit';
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

describeForms('06 deadlock', { raw: mod.transferStockRaw, drizzle: mod.transferStockDrizzle }, (transfer) => {
  it('moves stock from one variant to another', async () => {
    await transfer(1, 2, 3); // TEE-S 10 → 7, TEE-M 5 → 8
    expect([await stock(1), await stock(2)]).toEqual([7, 8]);
  });

  it('throws InsufficientStockError and changes nothing when there is not enough stock', async () => {
    await expect(transfer(4, 1, 99)).rejects.toBeInstanceOf(InsufficientStockError);
    expect([await stock(4), await stock(1)]).toEqual([2, 10]);
  });

  it('opposite-direction transfers never deadlock and conserve total stock', async () => {
    const hook = () => sleep(40); // right after the first lock: guarantees the two transfers collide
    const jobs = [transfer(1, 2, 1, hook), transfer(2, 1, 1, hook), transfer(1, 2, 1, hook), transfer(2, 1, 1, hook)];
    const results = await Promise.allSettled(jobs);
    expect(results.filter((r) => r.status === 'rejected')).toEqual([]); // a deadlock victim would show up here
    expect(await stock(1)).toBe(10); // two each way → net zero
    expect(await stock(2)).toBe(5);
  });
});
