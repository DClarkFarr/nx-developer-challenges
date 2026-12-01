import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { Db, Pool } from './client';

/**
 * Seed framework.
 *  - transient tables are truncated + re-seeded on EVERY run (checkout/transaction style challenges)
 *  - persistent tables are seeded once per `version` and then left alone, so indexes/tuning survive
 *    (large-table performance challenges). Bump `version` to force a re-seed; use { hard: true } to wipe all.
 */
export type SeedSpec = {
  app: string;
  version: number;
  transient: string[];
  persistent: string[];
  seedTransient?: (db: Db) => Promise<void>;
  seedPersistent?: (db: Db) => Promise<void>;
  /** runs after truncation, e.g. drop views or indexes that a challenge created */
  cleanup?: (conn: PoolConnection) => Promise<void>;
};

export async function dropAllViews(conn: PoolConnection) {
  const [views] = await conn.query<RowDataPacket[]>(
    'SELECT table_name AS name FROM information_schema.views WHERE table_schema = DATABASE()',
  );
  for (const v of views) await conn.query(`DROP VIEW IF EXISTS \`${v.name}\``);
}

export async function runSeed(ctx: { db: Db; pool: Pool }, spec: SeedSpec, opts: { hard?: boolean } = {}) {
  const { db, pool } = ctx;
  await pool.query(
    `CREATE TABLE IF NOT EXISTS _seed_meta (
       app VARCHAR(64) PRIMARY KEY,
       version INT NOT NULL,
       seeded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
     )`,
  );
  const [meta] = await pool.query<RowDataPacket[]>('SELECT version FROM _seed_meta WHERE app = ?', [spec.app]);
  const seedPersistent = spec.persistent.length > 0 && (opts.hard || meta[0]?.version !== spec.version);

  const conn = await pool.getConnection();
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    const wipe = seedPersistent ? [...spec.transient, ...spec.persistent] : spec.transient;
    for (const t of wipe) await conn.query(`TRUNCATE TABLE \`${t}\``);
    await spec.cleanup?.(conn);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    conn.release();
  }

  await spec.seedTransient?.(db);
  if (seedPersistent) {
    await spec.seedPersistent?.(db);
    await pool.query(
      'INSERT INTO _seed_meta (app, version) VALUES (?, ?) ON DUPLICATE KEY UPDATE version = VALUES(version), seeded_at = CURRENT_TIMESTAMP',
      [spec.app, spec.version],
    );
  }
}
