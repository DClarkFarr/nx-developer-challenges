import type { Form } from '@dc/challenge-kit';
import type { ProductFilters } from './challenges/05-product-search/challenge';

// With SOLUTIONS=1 the API serves the reference solutions, handy to see the finished storefront.
const use = process.env['SOLUTIONS'] === '1';
const m01 = () => (use ? import('./challenges/01-order-lines/solution') : import('./challenges/01-order-lines/challenge'));
const m02 = () => (use ? import('./challenges/02-unsold-products/solution') : import('./challenges/02-unsold-products/challenge'));
const m03 = () => (use ? import('./challenges/03-customer-revenue/solution') : import('./challenges/03-customer-revenue/challenge'));
const m04 = () => (use ? import('./challenges/04-keyset-pagination/solution') : import('./challenges/04-keyset-pagination/challenge'));
const m05 = () => (use ? import('./challenges/05-product-search/solution') : import('./challenges/05-product-search/challenge'));
const m06 = () => (use ? import('./challenges/06-latest-order/solution') : import('./challenges/06-latest-order/challenge'));
const m07 = () => (use ? import('./challenges/07-category-tree/solution') : import('./challenges/07-category-tree/challenge'));
const m08 = () => (use ? import('./challenges/08-top-sellers/solution') : import('./challenges/08-top-sellers/challenge'));
const m09 = () => (use ? import('./challenges/09-revenue-view/solution') : import('./challenges/09-revenue-view/challenge'));

export type Query = Record<string, string | undefined>;

export type Entry = {
  slug: string;
  id: string; // folder name under src/challenges
  title: string;
  level: 1 | 2 | 3;
  blurb: string;
  run: (form: Form, q: Query) => Promise<unknown>;
};

const num = (v: string | undefined) => (v === undefined || v === '' ? undefined : Number(v));

export const registry: Entry[] = [
  {
    slug: 'order-lines', id: '01-order-lines', title: 'Paid order lines', level: 1,
    blurb: 'Inner joins across orders, customers, items and variants.',
    run: async (form) => { const m = await m01(); return form === 'raw' ? m.orderLinesRaw() : m.orderLinesDrizzle(); },
  },
  {
    slug: 'unsold-products', id: '02-unsold-products', title: 'Unsold products', level: 2,
    blurb: 'Which products has nobody ever bought? LEFT JOIN / NOT EXISTS.',
    run: async (form) => { const m = await m02(); return form === 'raw' ? m.unsoldProductsRaw() : m.unsoldProductsDrizzle(); },
  },
  {
    slug: 'customer-revenue', id: '03-customer-revenue', title: 'Customer revenue', level: 2,
    blurb: 'Net revenue per customer: charges minus refunds, no fan-out.',
    run: async (form) => { const m = await m03(); return form === 'raw' ? m.customerRevenueRaw() : m.customerRevenueDrizzle(); },
  },
  {
    slug: 'catalog', id: '04-keyset-pagination', title: 'Catalog (keyset pagination)', level: 2,
    blurb: 'Cursor pagination with no OFFSET and no COUNT.',
    run: async (form, q) => {
      const m = await m04();
      const args = { limit: num(q['limit']) ?? 4, cursor: num(q['cursor']) ?? null };
      return form === 'raw' ? m.listVariantsPageRaw(args) : m.listVariantsPageDrizzle(args);
    },
  },
  {
    slug: 'search', id: '05-product-search', title: 'Product search', level: 2,
    blurb: 'Dynamic, injection-safe filters with EXISTS for price.',
    run: async (form, q) => {
      const m = await m05();
      const f: ProductFilters = {};
      if (q['q']) f.q = q['q'];
      if (num(q['categoryId']) !== undefined) f.categoryId = num(q['categoryId']);
      if (q['status']) f.status = q['status'] as ProductFilters['status'];
      if (num(q['minPriceCents']) !== undefined) f.minPriceCents = num(q['minPriceCents']);
      if (num(q['maxPriceCents']) !== undefined) f.maxPriceCents = num(q['maxPriceCents']);
      return form === 'raw' ? m.searchProductsRaw(f) : m.searchProductsDrizzle(f);
    },
  },
  {
    slug: 'latest-orders', id: '06-latest-order', title: 'Latest order per customer', level: 3,
    blurb: 'ROW_NUMBER() window function with tie-breaking.',
    run: async (form) => { const m = await m06(); return form === 'raw' ? m.latestOrderPerCustomerRaw() : m.latestOrderPerCustomerDrizzle(); },
  },
  {
    slug: 'categories', id: '07-category-tree', title: 'Category tree', level: 3,
    blurb: 'Recursive CTE over parent_id.',
    run: async (form, q) => {
      const m = await m07();
      const root = num(q['rootId']) ?? 1;
      return form === 'raw' ? m.categoryTreeRaw(root) : m.categoryTreeDrizzle(root);
    },
  },
  {
    slug: 'best-sellers', id: '08-top-sellers', title: 'Best sellers per category', level: 3,
    blurb: 'Top-N per group with aggregate + window function.',
    run: async (form) => { const m = await m08(); return form === 'raw' ? m.topSellersRaw() : m.topSellersDrizzle(); },
  },
  {
    slug: 'revenue', id: '09-revenue-view', title: 'Monthly revenue (view)', level: 2,
    blurb: 'Create a database view, then read it.',
    run: async (form) => {
      const m = await m09();
      if (form === 'raw') { await m.createMonthlyRevenueViewRaw(); return m.readMonthlyRevenueRaw(); }
      await m.createMonthlyRevenueViewDrizzle();
      return m.readMonthlyRevenueDrizzle();
    },
  },
];
