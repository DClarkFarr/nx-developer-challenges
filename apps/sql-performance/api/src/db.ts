import { createDb } from '@dc/db-core';

// This app owns the `sqlperf` database (specs run against `sqlperf_test`).
export const { db, pool, close } = createDb(process.env['DATABASE_URL'] ?? 'mysql://root:root@127.0.0.1:3307/sqlperf');
