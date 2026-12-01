import { products } from '@dc/db-core';
import { sql } from 'drizzle-orm';
import { createApp } from './app';
import { db } from './db';
import { resetSeed } from './seed';

const PORT = Number(process.env['PORT'] ?? 3340);

// Data is KEPT between restarts. It is only (re)seeded when the database is empty or you ask for it:
//   RESET_DATA=1 npm run dev:shop      or      npm run reset:shop
const [{ n }] = await db.select({ n: sql<number>`COUNT(*)`.mapWith(Number) }).from(products);
if (process.env['RESET_DATA'] === '1' || n === 0) {
  await resetSeed();
  console.log('shop data seeded');
} else {
  console.log('shop data kept (RESET_DATA=1 to reseed)');
}

createApp().listen(PORT, () => {
  console.log(`shop api on http://localhost:${PORT}`);
  console.log('demo login: ada@example.com / password123  (or register a new account)');
});
