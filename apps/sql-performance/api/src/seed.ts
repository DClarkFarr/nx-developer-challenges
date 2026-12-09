import { runSeed, type SeedSpec } from '@dc/db-core';
import { db, pool } from './db';
import { dropUserIndexes } from './perf';

/**
 * Large, PERSISTENT tables: generated once (set-based INSERT … SELECT, no per-row round trips) and kept across
 * restarts, so the indexes you build and the time you spend tuning are never thrown away.
 *
 *   dev profile  : 100k customers · 100k products · 200k variants · 400k orders · 1M order_items · 1M logs
 *   test profile : one fifth of that (specs run against sqlperf_test; same shape, faster to build)
 *
 * Shape matters for the challenges: orders are in created_at order (2025), 4% of orders are 'refunded', 30% of
 * order_items point at 50 "hot" variants, logs cluster on 2000 entity ids, product names are "<Adjective> <Noun> <n>".
 * The data is a pure function of the row number, so a re-seed always yields identical rows.
 */
const k = process.env['SEED_PROFILE'] === 'test' ? 1 : 5;
export const SIZE = {
  customers: 20_000 * k,
  products: 20_000 * k,
  variants: 40_000 * k,
  orders: 80_000 * k,
  orderItems: 200_000 * k,
  logs: 200_000 * k,
};

const KEYS = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
/** deterministic pseudo-random fraction in [0,1) from the row number `n` (Weyl sequence, one irrational per column) */
const h = (i: number, salt = 0) => `(MOD((n + ${salt}) * ${KEYS[i]}, 4294967296) / 4294967296)`;

const ADJ = ['Classic', 'Modern', 'Rugged', 'Soft', 'Urban', 'Trail', 'Everyday', 'Heritage', 'Alpine', 'Coastal'];
const NOUN = ['Tee', 'Hoodie', 'Jacket', 'Sneaker', 'Cap', 'Beanie', 'Backpack', 'Socks', 'Shorts', 'Scarf'];
const list = (a: string[]) => a.map((s) => `'${s}'`).join(', ');
const YEAR_SECONDS = 365 * 86_400;
const DIGITS = '(SELECT 0 AS d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9)';

async function seedLarge() {
  const { customers: C, products: P, variants: V, orders: O, orderItems: I, logs: L } = SIZE;
  const conn = await pool.getConnection();
  const run = async (label: string, sql: string) => {
    const t0 = Date.now();
    await conn.query(sql);
    console.log(`  seeded ${label} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  };
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('SET unique_checks = 0');
    await conn.query('DROP TABLE IF EXISTS _nums');
    await conn.query('CREATE TABLE _nums (n INT NOT NULL PRIMARY KEY)');
    const maxN = Math.max(I, L, V);
    await run(
      'number sequence',
      `INSERT INTO _nums (n)
       SELECT n FROM (
         SELECT 1 + a.d + b.d * 10 + c.d * 100 + e.d * 1000 + f.d * 10000 + g.d * 100000 AS n
           FROM ${DIGITS} a, ${DIGITS} b, ${DIGITS} c, ${DIGITS} e, ${DIGITS} f, ${DIGITS} g
       ) t WHERE n <= ${maxN} ORDER BY n`,
    );

    await run('categories', `INSERT INTO categories (id, name, parent_id) VALUES
      (1,'Apparel',NULL),(2,'Shoes',NULL),(3,'Accessories',NULL),(4,'T-Shirts',1),(5,'Hoodies',1)`);

    await run(
      `${C} customers`,
      `INSERT INTO customers (id, email, name, created_at)
       SELECT n, CONCAT('c', n, '@example.com'), CONCAT('Customer ', n),
              DATE_ADD('2024-01-01 00:00:00', INTERVAL FLOOR(${h(0)} * 365) DAY)
         FROM _nums WHERE n <= ${C}`,
    );

    await run(
      `${P} products`,
      `INSERT INTO products (id, category_id, name, slug, description, status, created_at)
       SELECT n, 1 + FLOOR(${h(1)} * 5),
              CONCAT(ELT(1 + FLOOR(${h(2)} * 10), ${list(ADJ)}), ' ', ELT(1 + FLOOR(${h(3)} * 10), ${list(NOUN)}), ' ', n),
              CONCAT('p-', n), 'Seeded product',
              CASE WHEN ${h(4)} < 0.8 THEN 'active' WHEN ${h(4)} < 0.95 THEN 'draft' ELSE 'archived' END,
              DATE_ADD('2024-01-01 00:00:00', INTERVAL FLOOR(${h(5)} * 730) DAY)
         FROM _nums WHERE n <= ${P}`,
    );

    await run(
      `${V} variants`,
      `INSERT INTO variants (id, product_id, sku, name, price_cents, stock, version)
       SELECT n, ((n - 1) DIV 2) + 1, CONCAT('SKU-', n), 'Default', 500 + FLOOR(${h(6)} * 20000), FLOOR(${h(7)} * 100), 0
         FROM _nums WHERE n <= ${V}`,
    );

    await run(
      `${O} orders`,
      `INSERT INTO orders (id, customer_id, status, total_cents, created_at)
       SELECT n, 1 + FLOOR(${h(1, 11)} * ${C}),
              CASE WHEN ${h(2, 11)} < 0.60 THEN 'paid' WHEN ${h(2, 11)} < 0.80 THEN 'shipped'
                   WHEN ${h(2, 11)} < 0.88 THEN 'pending' WHEN ${h(2, 11)} < 0.96 THEN 'cancelled' ELSE 'refunded' END,
              1000 + FLOOR(${h(3, 11)} * 50000),
              DATE_ADD('2025-01-01 00:00:00', INTERVAL FLOOR((n - 1) * ${YEAR_SECONDS} / ${O}) SECOND)
         FROM _nums WHERE n <= ${O}`,
    );

    await run(
      `${I} order_items`,
      `INSERT INTO order_items (id, order_id, variant_id, quantity, unit_price_cents)
       SELECT n, 1 + ((n - 1) MOD ${O}),
              CASE WHEN ${h(5, 23)} < 0.30 THEN 1 + FLOOR(${h(6, 23)} * 50) ELSE 1 + FLOOR(${h(7, 23)} * ${V}) END,
              1 + FLOOR(${h(0, 23)} * 3), 500 + FLOOR(${h(1, 23)} * 20000)
         FROM _nums WHERE n <= ${I}`,
    );

    await run(
      `${L} logs`,
      `INSERT INTO logs (id, entity_type, entity_id, action, payload, created_at)
       SELECT n, ELT(1 + FLOOR(${h(2, 5)} * 3), 'order', 'product', 'customer'), 1 + FLOOR(${h(3, 5)} * 2000),
              ELT(1 + FLOOR(${h(4, 5)} * 5), 'created', 'updated', 'viewed', 'paid', 'shipped'), JSON_OBJECT('seq', n),
              DATE_ADD('2025-01-01 00:00:00', INTERVAL FLOOR((n - 1) * ${YEAR_SECONDS} / ${L}) SECOND)
         FROM _nums WHERE n <= ${L}`,
    );

    await conn.query('DROP TABLE _nums');
  } finally {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => undefined);
    await conn.query('SET unique_checks = 1').catch(() => undefined);
    conn.release();
  }
  for (const t of ['customers', 'products', 'variants', 'orders', 'order_items', 'logs']) await pool.query(`ANALYZE TABLE \`${t}\``);
}

export const seedSpec: SeedSpec = {
  app: `sql-performance:${process.env['SEED_PROFILE'] === 'test' ? 'test' : 'dev'}`,
  version: 1, // bump to regenerate the large tables on next start
  // small, challenge-mutated tables: cleared on every start
  transient: ['cart_items', 'carts', 'sessions', 'daily_variant_stats', 'transactions'],
  // the big ones: seeded once per version
  persistent: ['logs', 'order_items', 'orders', 'variants', 'products', 'categories', 'customers'],
  seedPersistent: async () => {
    console.log('Seeding large tables (first run only, this can take a minute or two)…');
    await seedLarge();
  },
};

export const resetSeed = (opts: { hard?: boolean } = {}) => runSeed({ db, pool }, seedSpec, opts);

/** Back to a known state: your idx_/ft_ indexes dropped, summary tables cleared; big tables kept unless `hard`. */
export async function resetState(opts: { hard?: boolean } = {}) {
  await dropUserIndexes();
  await resetSeed(opts);
}
