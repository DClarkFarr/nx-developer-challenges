import { customers, sessions } from '@dc/db-core';
import { and, eq, gt, sql } from 'drizzle-orm';
import { hashPassword, hashToken, newToken, verifyPassword } from '../auth';
import { db } from '../db';
import { HttpError, isDuplicateKey } from '../errors';

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
export type PublicCustomer = { id: number; email: string; name: string };

async function startSession(customer: PublicCustomer) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_MS).toISOString().slice(0, 19).replace('T', ' '); // UTC
  await db.insert(sessions).values({ tokenHash: hashToken(token), customerId: customer.id, expiresAt });
  return { token, customer };
}

export async function register(input: { email?: string; name?: string; password?: string }) {
  const email = input.email?.trim().toLowerCase() ?? '';
  const name = input.name?.trim() ?? '';
  const password = input.password ?? '';
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'invalid_email', 'A valid email is required');
  if (!name) throw new HttpError(400, 'invalid_name', 'Name is required');
  if (password.length < 8) throw new HttpError(400, 'weak_password', 'Password must be at least 8 characters');

  try {
    const [res] = await db.insert(customers).values({ email, name, passwordHash: await hashPassword(password) });
    return startSession({ id: res.insertId, email, name });
  } catch (e) {
    if (isDuplicateKey(e)) throw new HttpError(409, 'email_taken', 'That email is already registered');
    throw e;
  }
}

export async function login(input: { email?: string; password?: string }) {
  const email = input.email?.trim().toLowerCase() ?? '';
  const [row] = await db.select().from(customers).where(eq(customers.email, email));
  const ok = row?.passwordHash ? await verifyPassword(input.password ?? '', row.passwordHash) : false;
  if (!row || !ok) throw new HttpError(401, 'invalid_credentials', 'Wrong email or password');
  return startSession({ id: row.id, email: row.email, name: row.name });
}

/** Returns the customer for a valid, unexpired bearer token, else null. */
export async function authenticate(token: string | undefined): Promise<PublicCustomer | null> {
  if (!token) return null;
  const [row] = await db
    .select({ id: customers.id, email: customers.email, name: customers.name })
    .from(sessions)
    .innerJoin(customers, eq(customers.id, sessions.customerId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, sql`UTC_TIMESTAMP()`)));
  return row ?? null;
}

export async function logout(token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
