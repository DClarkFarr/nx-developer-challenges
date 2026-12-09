import {
  ALL_TABLES, categories, customers, orderItems, orders, products, runSeed, transactions, variants,
  type Db, type SeedSpec,
} from '@dc/db-core';
import { db, pool } from './db';

/**
 * Small deterministic data for the write-side challenges. Everything is transient: wiped and re-seeded on every
 * API start, because these challenges mutate stock, orders and payments.
 *
 *   variants: 1 TEE-S $15 stock 10 · 2 TEE-M $15 stock 5 · 3 HOOD-M $45 stock 3 · 4 TRAIL-9 $90 stock 2 · 5 TRAIL-10 $90 stock 4
 *   orders:   1–6 are PAID ($15 each, one TEE-S) · 7 is PENDING ($30)
 */
async function seedData(d: Db) {
  await d.insert(categories).values([
    { id: 1, name: 'Apparel', parentId: null },
    { id: 2, name: 'Shoes', parentId: null },
    { id: 3, name: 'Accessories', parentId: null },
    { id: 4, name: 'T-Shirts', parentId: 1 },
    { id: 5, name: 'Hoodies', parentId: 1 },
  ]);
  await d.insert(customers).values([
    { id: 1, email: 'ada@example.com', name: 'Ada Lovelace' },
    { id: 2, email: 'grace@example.com', name: 'Grace Hopper' },
    { id: 3, email: 'linus@example.com', name: 'Linus Torvalds' },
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
    { id: 5, productId: 3, sku: 'TRAIL-10', name: 'Size 10', priceCents: 9000, stock: 4 },
  ]);
  await d.insert(orders).values([
    { id: 1, customerId: 1, status: 'paid', totalCents: 1500, createdAt: '2026-01-05 10:00:00' },
    { id: 2, customerId: 1, status: 'paid', totalCents: 1500, createdAt: '2026-01-06 10:00:00' },
    { id: 3, customerId: 2, status: 'paid', totalCents: 1500, createdAt: '2026-01-07 10:00:00' },
    { id: 4, customerId: 2, status: 'paid', totalCents: 1500, createdAt: '2026-01-08 10:00:00' },
    { id: 5, customerId: 3, status: 'paid', totalCents: 1500, createdAt: '2026-01-09 10:00:00' },
    { id: 6, customerId: 3, status: 'paid', totalCents: 1500, createdAt: '2026-01-10 10:00:00' },
    { id: 7, customerId: 1, status: 'pending', totalCents: 3000, createdAt: '2026-01-11 10:00:00' },
  ]);
  await d.insert(orderItems).values([
    ...[1, 2, 3, 4, 5, 6].map((orderId) => ({ orderId, variantId: 1, quantity: 1, unitPriceCents: 1500 })),
    { orderId: 7, variantId: 1, quantity: 2, unitPriceCents: 1500 },
  ]);
  await d.insert(transactions).values(
    [1, 2, 3, 4, 5, 6].map((orderId) => ({ orderId, type: 'charge' as const, amountCents: 1500, status: 'succeeded' as const })),
  );
}

export const seedSpec: SeedSpec = {
  app: 'sql-transactions', version: 1, transient: [...ALL_TABLES], persistent: [], seedTransient: seedData,
};

export const resetSeed = (opts: { hard?: boolean } = {}) => runSeed({ db, pool }, seedSpec, opts);
