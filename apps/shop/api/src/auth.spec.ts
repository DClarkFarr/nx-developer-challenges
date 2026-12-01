import { describe, expect, it } from 'vitest';
import { pool } from './db';
import { DEMO_PASSWORD } from './seed';
import { authenticate, login, logout, register } from './services/auth';

describe('auth', () => {
  it('registers a customer, stores only a password hash, and returns a working session token', async () => {
    const { token, customer } = await register({ email: 'New@Example.com ', name: 'New Person', password: 'hunter2hunter2' });
    expect(customer.email).toBe('new@example.com');
    const [rows] = await pool.query('SELECT password_hash AS h FROM customers WHERE id = ?', [customer.id]);
    const stored = (rows as { h: string }[])[0].h;
    expect(stored).not.toContain('hunter2');
    expect(stored).toMatch(/^[0-9a-f]+:[0-9a-f]+$/);
    expect(await authenticate(token)).toEqual(customer);
  });

  it('rejects duplicate emails and weak passwords', async () => {
    await expect(register({ email: 'ada@example.com', name: 'Dup', password: 'password123' })).rejects.toMatchObject({ status: 409, code: 'email_taken' });
    await expect(register({ email: 'x@example.com', name: 'X', password: 'short' })).rejects.toMatchObject({ status: 400, code: 'weak_password' });
  });

  it('logs in with the right password only', async () => {
    const ok = await login({ email: 'ada@example.com', password: DEMO_PASSWORD });
    expect(ok.customer.id).toBe(1);
    await expect(login({ email: 'ada@example.com', password: 'wrong-password' })).rejects.toMatchObject({ status: 401 });
    await expect(login({ email: 'nobody@example.com', password: DEMO_PASSWORD })).rejects.toMatchObject({ status: 401 });
  });

  it('logout and expiry invalidate a token', async () => {
    const { token } = await login({ email: 'ada@example.com', password: DEMO_PASSWORD });
    expect(await authenticate(token)).not.toBeNull();
    await logout(token);
    expect(await authenticate(token)).toBeNull();

    const second = await login({ email: 'ada@example.com', password: DEMO_PASSWORD });
    await pool.query("UPDATE sessions SET expires_at = UTC_TIMESTAMP() - INTERVAL 1 MINUTE");
    expect(await authenticate(second.token)).toBeNull();
    expect(await authenticate(undefined)).toBeNull();
  });
});
