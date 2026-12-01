import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'mysql',
  // _seed_meta is created by the seed framework (runSeed), not by the schema; keep drizzle-kit from treating it as a rename source
  tablesFilter: ['!_seed_meta'],
  schema: './libs/db-core/src/schema.ts',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? 'mysql://root:root@127.0.0.1:3307/sqlq' },
});
