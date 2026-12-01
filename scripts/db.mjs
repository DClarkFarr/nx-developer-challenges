// Usage: node scripts/db.mjs push <app>
// Pushes the Drizzle schema to <app>'s dev database and its *_test twin.
import { spawnSync } from 'node:child_process';

const APPS = {
  'sql-queries': { db: 'sqlq', config: 'apps/sql-queries/api/drizzle.config.ts' },
};
const [cmd, app] = process.argv.slice(2);
const cfg = APPS[app];
if (cmd !== 'push' || !cfg) {
  console.error(`Usage: node scripts/db.mjs push <${Object.keys(APPS).join('|')}>`);
  process.exit(1);
}
const base = process.env.MYSQL_URL_BASE ?? 'mysql://root:root@127.0.0.1:3307';
for (const name of [cfg.db, `${cfg.db}_test`]) {
  console.log(`\n→ drizzle-kit push → ${name}`);
  const r = spawnSync('npx', ['drizzle-kit', 'push', '--force', '--config', cfg.config], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: `${base}/${name}` },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
