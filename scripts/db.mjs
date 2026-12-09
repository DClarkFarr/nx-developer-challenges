// Usage: node scripts/db.mjs push <app>
// Creates the app's databases if missing (the docker init script only runs on a fresh volume),
// then pushes the Drizzle schema to the dev database and its *_test twin.
import { spawnSync } from 'node:child_process';
import mysql from 'mysql2/promise';

const APPS = {
  'sql-queries': { db: 'sqlq', config: 'apps/sql-queries/api/drizzle.config.ts' },
  shop: { db: 'shop', config: 'apps/shop/api/drizzle.config.ts' },
  'sql-transactions': { db: 'sqltx', config: 'apps/sql-transactions/api/drizzle.config.ts' },
  'sql-performance': { db: 'sqlperf', config: 'apps/sql-performance/api/drizzle.config.ts' },
};
const [cmd, app] = process.argv.slice(2);
const cfg = APPS[app];
if (cmd !== 'push' || !cfg) {
  console.error(`Usage: node scripts/db.mjs push <${Object.keys(APPS).join('|')}>`);
  process.exit(1);
}
const base = process.env.MYSQL_URL_BASE ?? 'mysql://root:root@127.0.0.1:3307';
const names = [cfg.db, `${cfg.db}_test`];

const admin = await mysql.createConnection(base);
for (const name of names) await admin.query(`CREATE DATABASE IF NOT EXISTS \`${name}\``);
await admin.end();

for (const name of names) {
  console.log(`\n→ drizzle-kit push → ${name}`);
  const r = spawnSync('npx', ['drizzle-kit', 'push', '--force', '--config', cfg.config], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: `${base}/${name}` },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
