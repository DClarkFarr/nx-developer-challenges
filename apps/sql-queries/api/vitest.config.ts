import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const ws = fileURLToPath(new URL('../../../', import.meta.url));
const dev = process.env['DATABASE_URL'] ?? 'mysql://root:root@127.0.0.1:3307/sqlq';
const testUrl = process.env['TEST_DATABASE_URL'] ?? dev.replace(/\/([^/?]+)(\?.*)?$/, '/$1_test$2');

export default defineConfig({
  root: ws,
  resolve: {
    alias: [
      { find: /^@dc\/db-core$/, replacement: `${ws}libs/db-core/src/index.ts` },
      { find: /^@dc\/challenge-kit\/vitest$/, replacement: `${ws}libs/challenge-kit/src/vitest.ts` },
      { find: /^@dc\/challenge-kit$/, replacement: `${ws}libs/challenge-kit/src/index.ts` },
    ],
  },
  test: {
    include: ['apps/sql-queries/api/src/**/*.spec.ts'],
    setupFiles: ['apps/sql-queries/api/src/test-setup.ts'],
    fileParallelism: false, // specs share one test database
    testTimeout: 20_000,
    hookTimeout: 30_000,
    env: { DATABASE_URL: testUrl, SEED_PROFILE: 'test', SOLUTIONS: process.env['SOLUTIONS'] ?? '' },
  },
});
