import { isDuplicateKey } from '@dc/challenge-kit';
import { transactions } from '@dc/db-core';
import { eq } from 'drizzle-orm';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { PaymentInput, PaymentResult } from './challenge';

const mismatch = () => new Error('Idempotency key was already used for a different payment');

export async function recordPaymentRaw(p: PaymentInput): Promise<PaymentResult> {
  try {
    const [res] = await pool.query<ResultSetHeader>(
      "INSERT INTO transactions (order_id, type, amount_cents, status, idempotency_key) VALUES (?, 'charge', ?, 'succeeded', ?)",
      [p.orderId, p.amountCents, p.idempotencyKey],
    );
    return { transactionId: res.insertId, replayed: false };
  } catch (e) {
    if (!isDuplicateKey(e)) throw e;
    const [rows] = await pool.query<RowDataPacket[]>('SELECT id, order_id, amount_cents FROM transactions WHERE idempotency_key = ?', [p.idempotencyKey]);
    const t = rows[0];
    if (t['order_id'] !== p.orderId || t['amount_cents'] !== p.amountCents) throw mismatch();
    return { transactionId: t['id'], replayed: true };
  }
}

export async function recordPaymentDrizzle(p: PaymentInput): Promise<PaymentResult> {
  try {
    const [res] = await db.insert(transactions).values({
      orderId: p.orderId, type: 'charge', amountCents: p.amountCents, status: 'succeeded', idempotencyKey: p.idempotencyKey,
    });
    return { transactionId: res.insertId, replayed: false };
  } catch (e) {
    if (!isDuplicateKey(e)) throw e;
    const [t] = await db.select().from(transactions).where(eq(transactions.idempotencyKey, p.idempotencyKey));
    if (t.orderId !== p.orderId || t.amountCents !== p.amountCents) throw mismatch();
    return { transactionId: t.id, replayed: true };
  }
}
