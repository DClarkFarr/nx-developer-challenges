import {
  ALL_TABLES, categories, customers, dropAllViews, logs, orderItems, orders, products, runSeed,
  seedBulk, transactions, variants, type Db, type SeedSpec,
} from '@dc/db-core';
import { db, pool } from './db';

/**
 * Small, hand-made, deterministic dataset. The specs assert exact values computed from THIS data,
 * so change it only together with the specs. Everything here is transient: reset on every app start.
 */
async function seedData(d: Db) {
  await d.insert(customers).values([
    { id: 1, email: 'ada@example.com', name: 'Ada Lovelace' },
    { id: 2, email: 'grace@example.com', name: 'Grace Hopper' },
    { id: 3, email: 'linus@example.com', name: 'Linus Torvalds' },
    { id: 4, email: 'margaret@example.com', name: 'Margaret Hamilton' }, // never orders
  ]);
  await d.insert(categories).values([
    { id: 1, name: 'Apparel', parentId: null },
    { id: 2, name: 'Shoes', parentId: null },
    { id: 3, name: 'Accessories', parentId: null },
    { id: 4, name: 'T-Shirts', parentId: 1 },
    { id: 5, name: 'Hoodies', parentId: 1 },
  ]);
  await d.insert(products).values([
    { id: 1, categoryId: 4, name: 'Classic Tee', slug: 'classic-tee', status: 'active', description: 'Soft cotton crew neck' },
    { id: 2, categoryId: 5, name: 'Logo Hoodie', slug: 'logo-hoodie', status: 'active', description: 'Heavyweight fleece' },
    { id: 3, categoryId: 2, name: 'Trail Runner', slug: 'trail-runner', status: 'active', description: 'Grippy trail shoe' },
    { id: 4, categoryId: 3, name: 'Canvas Cap', slug: 'canvas-cap', status: 'active', description: 'Six-panel cap' },
    { id: 5, categoryId: 3, name: 'Wool Beanie', slug: 'wool-beanie', status: 'draft', description: 'Merino beanie' },
    { id: 6, categoryId: 2, name: 'Retired Sneaker', slug: 'retired-sneaker', status: 'archived', description: 'Discontinued' },
    { id: 7, categoryId: 3, name: 'Mystery Box', slug: 'mystery-box', status: 'active', description: 'No variants yet' },
  ]);
  await d.insert(variants).values([
    { id: 1, productId: 1, sku: 'TEE-S', name: 'Small', priceCents: 1500, stock: 10 },
    { id: 2, productId: 1, sku: 'TEE-M', name: 'Medium', priceCents: 1500, stock: 5 },
    { id: 3, productId: 1, sku: 'TEE-L', name: 'Large', priceCents: 1600, stock: 0 },
    { id: 4, productId: 2, sku: 'HOOD-M', name: 'Medium', priceCents: 4500, stock: 3 },
    { id: 5, productId: 2, sku: 'HOOD-L', name: 'Large', priceCents: 4500, stock: 8 },
    { id: 6, productId: 3, sku: 'TRAIL-9', name: 'Size 9', priceCents: 9000, stock: 2 },
    { id: 7, productId: 3, sku: 'TRAIL-10', name: 'Size 10', priceCents: 9000, stock: 4 },
    { id: 8, productId: 4, sku: 'CAP-OS', name: 'One size', priceCents: 2000, stock: 20 },
    { id: 9, productId: 5, sku: 'BEAN-OS', name: 'One size', priceCents: 1800, stock: 7 },
    { id: 10, productId: 6, sku: 'OLD-8', name: 'Size 8', priceCents: 5000, stock: 1 },
  ]);
  await d.insert(orders).values([
    { id: 1, customerId: 1, status: 'paid', totalCents: 3000, createdAt: '2026-01-05 10:00:00' },
    { id: 2, customerId: 1, status: 'shipped', totalCents: 4500, createdAt: '2026-01-20 10:00:00' },
    { id: 3, customerId: 2, status: 'paid', totalCents: 10500, createdAt: '2026-02-03 10:00:00' },
    { id: 4, customerId: 2, status: 'cancelled', totalCents: 2000, createdAt: '2026-02-10 10:00:00' },
    { id: 5, customerId: 3, status: 'paid', totalCents: 6000, createdAt: '2026-02-15 10:00:00' },
    { id: 6, customerId: 3, status: 'refunded', totalCents: 9000, createdAt: '2026-03-01 10:00:00' },
  ]);
  await d.insert(orderItems).values([
    { orderId: 1, variantId: 1, quantity: 2, unitPriceCents: 1500 },
    { orderId: 2, variantId: 4, quantity: 1, unitPriceCents: 4500 },
    { orderId: 3, variantId: 6, quantity: 1, unitPriceCents: 9000 },
    { orderId: 3, variantId: 2, quantity: 1, unitPriceCents: 1500 },
    { orderId: 4, variantId: 8, quantity: 1, unitPriceCents: 2000 },
    { orderId: 5, variantId: 8, quantity: 3, unitPriceCents: 2000 },
    { orderId: 6, variantId: 7, quantity: 1, unitPriceCents: 9000 },
  ]);
  await d.insert(transactions).values([
    { orderId: 1, type: 'charge', amountCents: 3000, status: 'succeeded' },
    { orderId: 2, type: 'charge', amountCents: 4500, status: 'succeeded' },
    { orderId: 3, type: 'charge', amountCents: 10500, status: 'succeeded' },
    { orderId: 4, type: 'charge', amountCents: 2000, status: 'failed' },
    { orderId: 5, type: 'charge', amountCents: 6000, status: 'succeeded' },
    { orderId: 6, type: 'charge', amountCents: 9000, status: 'succeeded' },
    { orderId: 6, type: 'refund', amountCents: 9000, status: 'succeeded' },
  ]);
  await d.insert(logs).values([
    { entityType: 'order', entityId: 1, action: 'placed', payload: { source: 'web' } },
    { entityType: 'order', entityId: 4, action: 'cancelled', payload: { reason: 'payment_failed' } },
  ]);

  // The running app (profile "dev") also gets generated rows so pagination/search/reports have real volume.
  // Specs run with SEED_PROFILE=test and only see the hand-made rows above.
  if ((process.env['SEED_PROFILE'] ?? 'dev') === 'dev') {
    await seedBulk(d, { products: 300, customers: 40, orders: 500, idStart: 1000 });
  }
}

export const seedSpec: SeedSpec = {
  app: 'sql-queries',
  version: 1,
  transient: [...ALL_TABLES],
  persistent: [],
  seedTransient: seedData,
  cleanup: dropAllViews,
};

export const resetSeed = (opts: { hard?: boolean } = {}) => runSeed({ db, pool }, seedSpec, opts);
