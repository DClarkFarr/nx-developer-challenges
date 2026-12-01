import {
  Badge, Button, CategoryNav, CategoryPage, DataTable, OrderHistory, PageHeader, ProductGrid, Skeleton, Slot,
  callChallenge, useChallenge, type CategoryNode, type Form, type OrderSummary, type ViewState,
} from '@dc/ui';
import { useEffect, useState } from 'react';

export type ChallengeMeta = {
  slug: string; id: string; title: string; level: number; blurb: string;
  status: Record<Form, 'todo' | 'implemented' | 'error'>;
};

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const tone = (s: string) => (s === 'implemented' ? 'green' : s === 'error' ? 'red' : 'amber');
const CATEGORY_NAMES: Record<number, string> = { 1: 'Apparel', 2: 'Shoes', 3: 'Accessories', 4: 'T-Shirts', 5: 'Hoodies' };

export function Home({ board, onReset }: { board: ChallengeMeta[] | null; onReset: () => void }) {
  return (
    <>
      <section className="mb-10 rounded-3xl bg-gradient-to-br from-stone-900 to-indigo-900 p-10 text-white">
        <p className="text-sm font-medium text-indigo-200">sql-queries · read-side SQL</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Welcome to Query Shop</h1>
        <p className="mt-3 max-w-xl text-indigo-100">
          Every region of this storefront is powered by one SQL function you write. Regions whose challenge is
          unfinished show a banner while the rest of the page keeps working.
        </p>
        <Button variant="outline" className="mt-6 border-white/30 bg-white/10 text-white hover:bg-white/20" onClick={onReset}>
          Reset data
        </Button>
      </section>
      <PageHeader title="Challenges" blurb="Status shows whether the function still throws TODO. The vitest specs decide correctness." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(board ?? []).map((c) => (
          <a key={c.slug} href={`#/${c.slug}`} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between text-xs text-stone-400">
              <span>{c.id.slice(0, 2)}</span><span className="tracking-widest text-amber-500">{stars(c.level)}</span>
            </div>
            <h3 className="mt-2 font-medium">{c.title}</h3>
            <p className="mt-1 text-sm text-stone-500">{c.blurb}</p>
            <div className="mt-4 flex gap-2">
              <Badge tone={tone(c.status.raw)}>raw: {c.status.raw}</Badge>
              <Badge tone={tone(c.status.drizzle)}>drizzle: {c.status.drizzle}</Badge>
            </div>
          </a>
        ))}
        {board === null && [0, 1, 2].map((i) => <Skeleton key={i} />)}
      </div>
    </>
  );
}

/** Admin-style report: header + table. */
export function TablePage(props: { slug: string; title: string; blurb: string; form: Form; params?: Record<string, string | number> }) {
  const result = useChallenge<object[]>(props.slug, props.params ?? {}, props.form);
  return (
    <>
      <PageHeader title={props.title} blurb={props.blurb} />
      <Slot result={result} isEmpty={(r) => r.length === 0}>{(rows) => <DataTable rows={rows} />}</Slot>
    </>
  );
}

// ---- 01 · Orders -------------------------------------------------------------------------------------
type OrderLine = { orderId: number; email: string; sku: string; quantity: number };

export function Orders({ form }: { form: Form }) {
  const result = useChallenge<OrderLine[]>('order-lines', {}, form);
  return (
    <>
      <PageHeader title="Paid orders" blurb="Order history: one card per paid order, one row per line item." />
      <Slot result={result} isEmpty={(r) => r.length === 0}>
        {(lines) => {
          const byOrder = new Map<number, OrderSummary>();
          for (const l of lines) {
            const o = byOrder.get(l.orderId) ?? { id: l.orderId, customer: l.email, status: 'paid', lines: [] };
            o.lines.push({ sku: l.sku, quantity: l.quantity });
            byOrder.set(l.orderId, o);
          }
          return <OrderHistory orders={[...byOrder.values()]} />;
        }}
      </Slot>
    </>
  );
}

// ---- 02 · Unsold -------------------------------------------------------------------------------------
export function Unsold({ form }: { form: Form }) {
  const result = useChallenge<{ id: number; name: string }[]>('unsold-products', {}, form);
  return (
    <>
      <PageHeader title="Unsold products" blurb="Merchandising watch-list: products nobody has ever ordered." />
      <Slot result={result} isEmpty={(r) => r.length === 0} emptyText="Every product has sold at least once.">
        {(rows) => <ProductGrid items={rows.map((p) => ({ key: p.id, name: p.name, subtitle: `product #${p.id}`, badge: <Badge tone="amber">never ordered</Badge> }))} />}
      </Slot>
    </>
  );
}

// ---- 04 · Catalog (+ 07 category sidebar) -------------------------------------------------------------
type VariantItem = { id: number; sku: string; priceCents: number };
type Page = { items: VariantItem[]; nextCursor: number | null };

function CategorySidebar({ form }: { form: Form }) {
  const result = useChallenge<CategoryNode[]>('categories', { rootId: 1 }, form);
  return <Slot result={result} isEmpty={(n) => n.length === 0}>{(nodes) => <CategoryNav nodes={nodes} />}</Slot>;
}

export function Catalog({ form }: { form: Form }) {
  const [items, setItems] = useState<VariantItem[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [state, setState] = useState<ViewState<Page>>({ state: 'loading' });
  const [busy, setBusy] = useState(false);

  const load = async (next: number | null) => {
    setBusy(true);
    const r = await callChallenge<Page>('catalog', { limit: 4, cursor: next ?? undefined }, form);
    setState(r);
    if (r.state === 'ok') {
      setItems((prev) => (next === null ? r.data.items : [...prev, ...r.data.items]));
      setCursor(r.data.nextCursor);
    }
    setBusy(false);
  };
  useEffect(() => { void load(null); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <CategoryPage
      title="Catalog"
      blurb="Keyset-paginated: 4 variants per page. The sidebar is the category-tree challenge."
      sidebarTitle="Categories"
      sidebar={<CategorySidebar form={form} />}
    >
      {state.state === 'ok' || items.length > 0 ? (
        <>
          <ProductGrid items={items.map((v) => ({ key: v.id, name: v.sku, subtitle: `variant #${v.id}`, priceCents: v.priceCents }))} />
          <div className="mt-8 flex justify-center">
            {cursor !== null
              ? <Button variant="outline" disabled={busy} onClick={() => load(cursor)}>{busy ? 'Loading…' : 'Load more'}</Button>
              : <p className="text-sm text-stone-400">You've reached the end.</p>}
          </div>
        </>
      ) : (
        <Slot result={state}>{() => null}</Slot>
      )}
    </CategoryPage>
  );
}

// ---- 05 · Search -------------------------------------------------------------------------------------
type Hit = { id: number; name: string; status: string };

export function Search({ form }: { form: Form }) {
  const [draft, setDraft] = useState({ q: '', status: '', categoryId: '', minPrice: '', maxPrice: '' });
  const [applied, setApplied] = useState(draft);
  const toCents = (v: string) => (v === '' ? undefined : Math.round(Number(v) * 100));
  const result = useChallenge<Hit[]>('search', {
    q: applied.q, status: applied.status, categoryId: applied.categoryId,
    minPriceCents: toCents(applied.minPrice), maxPriceCents: toCents(applied.maxPrice),
  }, form);
  const field = 'rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm';
  const set = (k: keyof typeof draft) => (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value });
  const toolbar = (
    <form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); setApplied(draft); }}>
      <input className={field} placeholder="Name contains…" value={draft.q} onChange={set('q')} />
      <select className={field} value={draft.status} onChange={set('status')}>
        <option value="">Any status</option><option>active</option><option>draft</option><option>archived</option>
      </select>
      <select className={field} value={draft.categoryId} onChange={set('categoryId')}>
        <option value="">Any category</option>
        {Object.entries(CATEGORY_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <input className={`${field} w-28`} placeholder="Min $" inputMode="decimal" value={draft.minPrice} onChange={set('minPrice')} />
      <input className={`${field} w-28`} placeholder="Max $" inputMode="decimal" value={draft.maxPrice} onChange={set('maxPrice')} />
      <Button type="submit">Search</Button>
    </form>
  );
  return (
    <CategoryPage title="Search" blurb="All filters are optional and combine with AND. Price filters match if any variant is in range." toolbar={toolbar}>
      <Slot result={result} isEmpty={(r) => r.length === 0} emptyText="No products match.">
        {(hits) => <ProductGrid items={hits.map((h) => ({ key: h.id, name: h.name, subtitle: `product #${h.id}`, badge: <Badge tone={h.status === 'active' ? 'green' : 'neutral'}>{h.status}</Badge> }))} />}
      </Slot>
    </CategoryPage>
  );
}

// ---- 08 · Best sellers --------------------------------------------------------------------------------
type Seller = { categoryId: number; sku: string; unitsSold: number; place: number };

export function BestSellers({ form }: { form: Form }) {
  const result = useChallenge<Seller[]>('best-sellers', {}, form);
  return (
    <>
      <PageHeader title="Best sellers" blurb="Top 2 variants per category by units sold (cancelled orders ignored)." />
      <Slot result={result} isEmpty={(r) => r.length === 0}>
        {(rows) => {
          const cats = [...new Set(rows.map((r) => r.categoryId))];
          return (
            <div className="space-y-10">
              {cats.map((c) => (
                <section key={c}>
                  <h2 className="mb-3 text-lg font-semibold">{CATEGORY_NAMES[c] ?? `Category ${c}`}</h2>
                  <ProductGrid items={rows.filter((r) => r.categoryId === c).map((r) => ({
                    key: r.sku, name: r.sku, subtitle: `${r.unitsSold} sold`, badge: <Badge tone="indigo">#{r.place}</Badge>,
                  }))} />
                </section>
              ))}
            </div>
          );
        }}
      </Slot>
    </>
  );
}
