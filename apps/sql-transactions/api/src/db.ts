import { createDb } from '@dc/db-core';

// This app owns the `sqltx` database (specs run against `sqltx_test`).
export const { db, pool, close } = createDb(process.env['DATABASE_URL'] ?? 'mysql://root:root@127.0.0.1:3307/sqltx');
