import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'mysql',
  schema: './libs/db-core/src/schema.ts',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? 'mysql://root:root@127.0.0.1:3307/shop' },
});
