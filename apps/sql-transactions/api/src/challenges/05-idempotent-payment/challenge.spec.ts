import { describeForms } from '@dc/challenge-kit/vitest';
import type { RowDataPacket } from 'mysql2/promise';
import { expect, it } from 'vitest';
import { pool } from '../../db';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');
const withKey = async (key: string) => {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT id, order_id AS orderId, amount_cents AS amountCents FROM transactions WHERE idempotency_key = ?', [key]);
  return rows;
};

describeForms('05 idempotent payment', { raw: mod.recordPaymentRaw, drizzle: mod.recordPaymentDrizzle }, (recordPayment) => {
  const pay = { orderId: 7, amountCents: 3000, idempotencyKey: 'pay-123' };

  it('records the first payment', async () => {
    const r = await recordPayment(pay);
    expect(r.replayed).toBe(false);
    expect(await withKey('pay-123')).toEqual([{ id: r.transactionId, orderId: 7, amountCents: 3000 }]);
  });

  it('replays the same key: same transaction id, no second row', async () => {
    const first = await recordPayment(pay);
    const second = await recordPayment(pay);
    expect(second).toEqual({ transactionId: first.transactionId, replayed: true });
    expect(await withKey('pay-123')).toHaveLength(1);
  });

  it('rejects the same key used for a different payment', async () => {
    await recordPayment(pay);
    await expect(recordPayment({ ...pay, amountCents: 9999 })).rejects.toThrow(/different/i);
    await expect(recordPayment({ ...pay, orderId: 1 })).rejects.toThrow(/different/i);
    expect(await withKey('pay-123')).toHaveLength(1);
  });

  it('5 concurrent requests with one key → one row, one non-replay, one shared id', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => recordPayment(pay)));
    expect(new Set(results.map((r) => r.transactionId)).size).toBe(1);
    expect(results.filter((r) => !r.replayed)).toHaveLength(1);
    expect(await withKey('pay-123')).toHaveLength(1);
  });
});
