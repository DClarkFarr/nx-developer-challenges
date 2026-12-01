import type { Db } from './client';
import { customers, orderItems, orders, products, transactions, variants } from './schema';

/**
 * Deterministic bulk data (same seed → same rows) so a dev/demo database has enough rows for pagination,
 * search and reports to be meaningful. Ids start at `idStart` so hand-written seed rows never collide.
 * Bulk customers have no password (they cannot log in).
 */
export type BulkOptions = { products: number; customers: number; orders: number; seed?: number; idStart?: number };

const ADJ = ['Classic', 'Modern', 'Rugged', 'Soft', 'Urban', 'Trail', 'Everyday', 'Heritage', 'Alpine', 'Coastal'] as const;
const NOUN = ['Tee', 'Hoodie', 'Jacket', 'Sneaker', 'Cap', 'Beanie', 'Backpack', 'Socks', 'Shorts', 'Scarf'] as const;
const SIZES = ['S', 'M', 'L', 'XL'] as const;
const CATEGORY_IDS = [2, 3, 4, 5] as const;
const ORDER_STATUSES = ['paid', 'paid', 'paid', 'shipped', 'shipped', 'cancelled', 'refunded', 'pending'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const chunk = <T>(rows: T[], n = 500): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += n) out.push(rows.slice(i, i + n));
  return out;
};

export async function seedBulk(d: Db, o: BulkOptions) {
  let s = o.seed ?? 42;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
  const pick = <T>(a: readonly T[]): T => a[int(0, a.length - 1)];
  const base = o.idStart ?? 1000;

  const productRows: (typeof products.$inferInsert)[] = [];
  const variantRows: (typeof variants.$inferInsert & { id: number })[] = [];
  let variantId = base;
  for (let i = 0; i < o.products; i++) {
    const id = base + i;
    const roll = rnd();
    productRows.push({
      id,
      categoryId: pick(CATEGORY_IDS),
      name: `${pick(ADJ)} ${pick(NOUN)} ${i + 1}`,
      slug: `bulk-${id}`,
      description: 'Generated demo product',
      status: roll < 0.85 ? 'active' : roll < 0.93 ? 'draft' : 'archived',
    });
    const n = int(1, 4);
    for (let j = 0; j < n; j++) {
      variantRows.push({
        id: variantId++,
        productId: id,
        sku: `B${id}-${SIZES[j]}`,
        name: SIZES[j],
        priceCents: int(9, 150) * 100,
        stock: int(0, 40),
      });
    }
  }
  for (const c of chunk(productRows)) await d.insert(products).values(c);
  for (const c of chunk(variantRows)) await d.insert(variants).values(c);

  const customerRows = Array.from({ length: o.customers }, (_, i) => ({
    id: base + i, email: `shopper${i + 1}@example.com`, name: `Shopper ${i + 1}`,
  }));
  for (const c of chunk(customerRows)) await d.insert(customers).values(c);

  const orderRows: (typeof orders.$inferInsert)[] = [];
  const itemRows: (typeof orderItems.$inferInsert)[] = [];
  const txRows: (typeof transactions.$inferInsert)[] = [];
  for (let k = 0; k < o.orders; k++) {
    const id = base + k;
    const status = pick(ORDER_STATUSES);
    const lineCount = int(1, 3);
    const chosen = new Set<number>();
    let total = 0;
    for (let l = 0; l < lineCount; l++) {
      const v = pick(variantRows);
      if (chosen.has(v.id)) continue;
      chosen.add(v.id);
      const quantity = int(1, 3);
      total += v.priceCents * quantity;
      itemRows.push({ orderId: id, variantId: v.id, quantity, unitPriceCents: v.priceCents });
    }
    orderRows.push({
      id,
      customerId: base + int(0, o.customers - 1),
      status,
      totalCents: total,
      createdAt: `2026-${pad(int(1, 11))}-${pad(int(1, 28))} ${pad(int(0, 23))}:00:00`,
    });
    if (status === 'cancelled') txRows.push({ orderId: id, type: 'charge', amountCents: total, status: 'failed' });
    else if (status !== 'pending') {
      txRows.push({ orderId: id, type: 'charge', amountCents: total, status: 'succeeded' });
      if (status === 'refunded') txRows.push({ orderId: id, type: 'refund', amountCents: total, status: 'succeeded' });
    }
  }
  for (const c of chunk(orderRows)) await d.insert(orders).values(c);
  for (const c of chunk(itemRows)) await d.insert(orderItems).values(c);
  for (const c of chunk(txRows)) await d.insert(transactions).values(c);
}
