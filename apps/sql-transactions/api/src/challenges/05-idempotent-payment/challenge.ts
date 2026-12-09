import { todo } from '@dc/challenge-kit';
// import { isDuplicateKey } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { transactions } from '@dc/db-core';
// import { eq } from 'drizzle-orm';
// import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

export type PaymentInput = { orderId: number; amountCents: number; idempotencyKey: string };
export type PaymentResult = { transactionId: number; replayed: boolean };

export async function recordPaymentRaw(_p: PaymentInput): Promise<PaymentResult> {
  return todo('05 recordPaymentRaw');
}

export async function recordPaymentDrizzle(_p: PaymentInput): Promise<PaymentResult> {
  return todo('05 recordPaymentDrizzle');
}
