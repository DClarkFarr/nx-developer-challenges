import { createDb } from '@dc/db-core';

// This app owns the `sqlq` database (specs run against `sqlq_test`, see vitest.config.ts).
export const { db, pool, close } = createDb(process.env['DATABASE_URL'] ?? 'mysql://root:root@127.0.0.1:3307/sqlq');
