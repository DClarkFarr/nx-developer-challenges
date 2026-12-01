import { sql } from 'drizzle-orm';
import { date, datetime, int, json, mysqlEnum, mysqlTable, text, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import type { AnyMySqlColumn } from 'drizzle-orm/mysql-core';

const createdAt = () => datetime('created_at', { mode: 'string' }).notNull().default(sql`CURRENT_TIMESTAMP`);

export const customers = mysqlTable('customers', {
  id: int('id').autoincrement().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  /** scrypt hash `salt:hash`; null for customers who cannot log in (e.g. bulk-generated shoppers) */
  passwordHash: varchar('password_hash', { length: 255 }),
  createdAt: createdAt(),
});

export const categories = mysqlTable('categories', {
  id: int('id').autoincrement().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  parentId: int('parent_id').references((): AnyMySqlColumn => categories.id),
});

export const products = mysqlTable('products', {
  id: int('id').autoincrement().primaryKey(),
  categoryId: int('category_id').notNull().references(() => categories.id),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull().unique(),
  description: text('description'),
  status: mysqlEnum('status', ['active', 'draft', 'archived']).notNull().default('draft'),
  createdAt: createdAt(),
});

export const variants = mysqlTable('variants', {
  id: int('id').autoincrement().primaryKey(),
  productId: int('product_id').notNull().references(() => products.id),
  sku: varchar('sku', { length: 64 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  priceCents: int('price_cents').notNull(),
  stock: int('stock').notNull().default(0),
  /** optimistic-locking counter */
  version: int('version').notNull().default(0),
});

export const orders = mysqlTable('orders', {
  id: int('id').autoincrement().primaryKey(),
  customerId: int('customer_id').notNull().references(() => customers.id),
  status: mysqlEnum('status', ['pending', 'paid', 'shipped', 'cancelled', 'refunded']).notNull().default('pending'),
  totalCents: int('total_cents').notNull(),
  createdAt: createdAt(),
});

export const orderItems = mysqlTable('order_items', {
  id: int('id').autoincrement().primaryKey(),
  orderId: int('order_id').notNull().references(() => orders.id),
  variantId: int('variant_id').notNull().references(() => variants.id),
  quantity: int('quantity').notNull(),
  unitPriceCents: int('unit_price_cents').notNull(),
});

export const transactions = mysqlTable('transactions', {
  id: int('id').autoincrement().primaryKey(),
  orderId: int('order_id').notNull().references(() => orders.id),
  type: mysqlEnum('type', ['charge', 'refund']).notNull(),
  amountCents: int('amount_cents').notNull(),
  status: mysqlEnum('status', ['succeeded', 'failed']).notNull(),
  idempotencyKey: varchar('idempotency_key', { length: 64 }).unique(),
  createdAt: createdAt(),
});

export const logs = mysqlTable('logs', {
  id: int('id').autoincrement().primaryKey(),
  entityType: varchar('entity_type', { length: 50 }).notNull(),
  entityId: int('entity_id').notNull(),
  action: varchar('action', { length: 50 }).notNull(),
  payload: json('payload'),
  createdAt: createdAt(),
});

export const dailyVariantStats = mysqlTable(
  'daily_variant_stats',
  {
    id: int('id').autoincrement().primaryKey(),
    day: date('day', { mode: 'string' }).notNull(),
    variantId: int('variant_id').notNull().references(() => variants.id),
    unitsSold: int('units_sold').notNull().default(0),
    revenueCents: int('revenue_cents').notNull().default(0),
  },
  (t) => [uniqueIndex('uq_day_variant').on(t.day, t.variantId)],
);

export const carts = mysqlTable('carts', {
  id: int('id').autoincrement().primaryKey(),
  customerId: int('customer_id').notNull().unique().references(() => customers.id),
  createdAt: createdAt(),
});

export const cartItems = mysqlTable(
  'cart_items',
  {
    id: int('id').autoincrement().primaryKey(),
    cartId: int('cart_id').notNull().references(() => carts.id),
    variantId: int('variant_id').notNull().references(() => variants.id),
    quantity: int('quantity').notNull(),
  },
  (t) => [uniqueIndex('uq_cart_variant').on(t.cartId, t.variantId)],
);

/** Opaque bearer-token sessions; only the SHA-256 of the token is stored. */
export const sessions = mysqlTable('sessions', {
  tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
  customerId: int('customer_id').notNull().references(() => customers.id),
  expiresAt: datetime('expires_at', { mode: 'string' }).notNull(),
  createdAt: createdAt(),
});

/** Every table in the base schema, children first (handy for truncation lists). */
export const ALL_TABLES = [
  'cart_items', 'carts', 'sessions', 'daily_variant_stats', 'logs', 'transactions', 'order_items', 'orders',
  'variants', 'products', 'categories', 'customers',
] as const;
