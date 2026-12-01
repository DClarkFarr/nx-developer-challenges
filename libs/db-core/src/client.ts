import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from './schema';

/** Each challenge app calls this once with its own DATABASE_URL, so apps never share data. */
export function createDb(url: string) {
  const pool = mysql.createPool({ uri: url, connectionLimit: 10, dateStrings: true, decimalNumbers: true });
  const db = drizzle({ client: pool, schema, mode: 'default' });
  return { pool, db, close: () => pool.end() };
}

export type Db = ReturnType<typeof createDb>['db'];
export type Pool = ReturnType<typeof createDb>['pool'];
