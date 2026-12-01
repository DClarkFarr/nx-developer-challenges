import { ALL_TABLES, categories, customers, products, runSeed, seedBulk, variants, type Db, type SeedSpec } from '@dc/db-core';
import { hashPassword } from './auth';
import { db, pool } from './db';

export const DEMO_PASSWORD = 'password123';

async function seedData(d: Db) {
  await d.insert(categories).values([
    { id: 1, name: 'Apparel', parentId: null },
    { id: 2, name: 'Shoes', parentId: null },
    { id: 3, name: 'Accessories', parentId: null },
    { id: 4, name: 'T-Shirts', parentId: 1 },
    { id: 5, name: 'Hoodies', parentId: 1 },
  ]);
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  await d.insert(customers).values([
    { id: 1, email: 'ada@example.com', name: 'Ada Lovelace', passwordHash },
    { id: 2, email: 'grace@example.com', name: 'Grace Hopper', passwordHash },
  ]);
  await d.insert(products).values([
    { id: 1, categoryId: 4, name: 'Classic Tee', slug: 'classic-tee', status: 'active', description: 'Soft cotton crew neck' },
    { id: 2, categoryId: 5, name: 'Logo Hoodie', slug: 'logo-hoodie', status: 'active', description: 'Heavyweight fleece' },
    { id: 3, categoryId: 2, name: 'Trail Runner', slug: 'trail-runner', status: 'active', description: 'Grippy trail shoe' },
  ]);
  await d.insert(variants).values([
    { id: 1, productId: 1, sku: 'TEE-S', name: 'Small', priceCents: 1500, stock: 10 },
    { id: 2, productId: 1, sku: 'TEE-M', name: 'Medium', priceCents: 1500, stock: 5 },
    { id: 3, productId: 2, sku: 'HOOD-M', name: 'Medium', priceCents: 4500, stock: 3 },
    { id: 4, productId: 3, sku: 'TRAIL-9', name: 'Size 9', priceCents: 9000, stock: 2 },
  ]);
  // Demo/dev data: enough products that the shop needs pagination. Specs use SEED_PROFILE=test (rows above only).
  if ((process.env['SEED_PROFILE'] ?? 'dev') === 'dev') {
    await seedBulk(d, { products: 150, customers: 30, orders: 120, idStart: 1000 });
  }
}

/** Transient = wiped on every reseed. The API only reseeds when the DB is empty or RESET_DATA=1 (see main.ts). */
export const seedSpec: SeedSpec = {
  app: 'shop', version: 1, transient: [...ALL_TABLES], persistent: [], seedTransient: seedData,
};

export const resetSeed = (opts: { hard?: boolean } = {}) => runSeed({ db, pool }, seedSpec, opts);
