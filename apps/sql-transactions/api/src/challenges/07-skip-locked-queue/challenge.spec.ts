import { describeForms } from '@dc/challenge-kit/vitest';
import type { RowDataPacket } from 'mysql2/promise';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describeForms('07 SKIP LOCKED queue', { raw: mod.claimNextOrderRaw, drizzle: mod.claimNextOrderDrizzle }, (claim) => {
  it('claims the lowest paid order, marks it shipped and logs the worker', async () => {
    expect(await claim('w1')).toBe(1);
    const [o] = await pool.query<RowDataPacket[]>('SELECT status FROM orders WHERE id = 1');
    expect(o[0]['status']).toBe('shipped');
    const [l] = await pool.query<RowDataPacket[]>("SELECT entity_id AS id, action, JSON_UNQUOTE(JSON_EXTRACT(payload, '$.workerId')) AS worker FROM logs");
    expect(l).toEqual([expect.objectContaining({ id: 1, action: 'shipped', worker: 'w1' })]);
  });

  it('returns null when nothing is left (pending orders are not claimable)', async () => {
    for (let i = 0; i < 6; i++) expect(await claim('w')).not.toBeNull();
    expect(await claim('w')).toBeNull();
  });

  it('6 concurrent workers each claim a different order', async () => {
    const hook = () => sleep(30); // simulates work between choosing and finishing the claim
    const ids = await Promise.all(Array.from({ length: 6 }, (_, i) => claim(`worker-${i + 1}`, hook)));
    expect([...ids].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    const [paid] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM orders WHERE status = 'paid'");
    expect(Number(paid[0]['n'])).toBe(0);
    const [logRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM logs');
    expect(Number(logRows[0]['n'])).toBe(6);
    expect(await claim('late-worker')).toBeNull();
  });
});
