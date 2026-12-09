import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const ws = fileURLToPath(new URL('../../../', import.meta.url));
const dev = process.env['DATABASE_URL'] ?? 'mysql://root:root@127.0.0.1:3307/sqlperf';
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
    include: ['apps/sql-performance/api/src/**/*.spec.ts'],
    setupFiles: ['apps/sql-performance/api/src/test-setup.ts'],
    fileParallelism: false, // specs share one test database (and create/drop its indexes)
    testTimeout: 180_000, // creating indexes / rebuilding summaries on 100k+ rows takes seconds
    hookTimeout: 900_000, // the very first hook seeds ~600k rows into sqlperf_test (once)
    env: { DATABASE_URL: testUrl, SOLUTIONS: process.env['SOLUTIONS'] ?? '', SEED_PROFILE: 'test' },
  },
});
