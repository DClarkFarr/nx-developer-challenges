import { Badge, Button, ChallengeBanner, DataTable, PageHeader, ProductCard, formatCents } from '@dc/ui';
import { useState, type ReactNode } from 'react';
import { callChallenge, useChallenge, type Form, type Result } from './api';

export type ChallengeMeta = {
  slug: string; id: string; title: string; level: number; blurb: string;
  status: Record<Form, 'todo' | 'implemented' | 'error'>;
};

const Skeleton = () => <div className="h-40 animate-pulse rounded-2xl bg-stone-200/70" />;

/** Renders loading / TODO banner / error / data for any challenge result. */
export function ResultView<T>({ result, children }: { result: Result<T>; children: (data: T) => ReactNode }) {
  if (result.state === 'loading') return <Skeleton />;
  if (result.state === 'todo') return <ChallengeBanner title={result.info.title} message={result.info.message} readme={result.info.readme} />;
  if (result.state === 'error') {
    return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 font-mono text-sm text-rose-900">{result.message}</div>;
  }
  return <>{children(result.data)}</>;
}

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const tone = (s: string) => (s === 'implemented' ? 'green' : s === 'error' ? 'red' : 'amber');

export function Home({ board, onReset }: { board: ChallengeMeta[] | null; onReset: () => void }) {
  return (
    <>
      <section className="mb-10 rounded-3xl bg-gradient-to-br from-stone-900 to-indigo-900 p-10 text-white">
        <p className="text-sm font-medium text-indigo-200">sql-queries · read-side SQL</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Welcome to Query Shop</h1>
        <p className="mt-3 max-w-xl text-indigo-100">
          Every page of this storefront is powered by one SQL function you write. Pages with an unimplemented
          challenge show a banner. Implement it, then refresh.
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

export function TablePage(props: { slug: string; title: string; blurb: string; form: Form; params?: Record<string, string | number> }) {
  const result = useChallenge<object[]>(props.slug, props.params ?? {}, props.form);
  return (
    <>
      <PageHeader title={props.title} blurb={props.blurb} />
      <ResultView result={result}>{(rows) => <DataTable rows={rows} />}</ResultView>
    </>
  );
}

type VariantItem = { id: number; sku: string; priceCents: number };
type Page = { items: VariantItem[]; nextCursor: number | null };

export function Catalog({ form }: { form: Form }) {
  const [items, setItems] = useState<VariantItem[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [state, setState] = useState<Result<Page>>({ state: 'loading' });
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async (next: number | null) => {
    setBusy(true);
    const r = await callChallenge<Page>('catalog', { limit: 4, cursor: next ?? undefined }, form);
    setState(r);
    if (r.state === 'ok') { setItems((prev) => (next === null ? r.data.items : [...prev, ...r.data.items])); setCursor(r.data.nextCursor); }
    setBusy(false);
  };
  if (!started) { setStarted(true); void load(null); }

  return (
    <>
      <PageHeader title="Catalog" blurb="Keyset-paginated: 4 variants per page. The cursor is the last id you saw." />
      {state.state !== 'ok' && state.state !== 'loading' ? <ResultView result={state}>{() => null}</ResultView> : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((v) => <ProductCard key={v.id} name={v.sku} subtitle={`variant #${v.id}`} priceCents={v.priceCents} />)}
          </div>
          {state.state === 'loading' && items.length === 0 && <Skeleton />}
          <div className="mt-8 flex justify-center">
            {cursor !== null
              ? <Button variant="outline" disabled={busy} onClick={() => load(cursor)}>{busy ? 'Loading…' : 'Load more'}</Button>
              : items.length > 0 && <p className="text-sm text-stone-400">You've reached the end.</p>}
          </div>
        </>
      )}
    </>
  );
}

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
  return (
    <>
      <PageHeader title="Search" blurb="All filters are optional and combine with AND. Price filters match if any variant is in range." />
      <form className="mb-8 flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); setApplied(draft); }}>
        <input className={field} placeholder="Name contains…" value={draft.q} onChange={set('q')} />
        <select className={field} value={draft.status} onChange={set('status')}>
          <option value="">Any status</option><option>active</option><option>draft</option><option>archived</option>
        </select>
        <select className={field} value={draft.categoryId} onChange={set('categoryId')}>
          <option value="">Any category</option><option value="1">Apparel</option><option value="2">Shoes</option>
          <option value="3">Accessories</option><option value="4">T-Shirts</option><option value="5">Hoodies</option>
        </select>
        <input className={`${field} w-28`} placeholder="Min $" inputMode="decimal" value={draft.minPrice} onChange={set('minPrice')} />
        <input className={`${field} w-28`} placeholder="Max $" inputMode="decimal" value={draft.maxPrice} onChange={set('maxPrice')} />
        <Button type="submit">Search</Button>
      </form>
      <ResultView result={result}>
        {(hits) => hits.length === 0
          ? <p className="text-sm text-stone-500">No products match.</p>
          : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {hits.map((h) => <ProductCard key={h.id} name={h.name} subtitle={`product #${h.id}`} badge={<Badge tone={h.status === 'active' ? 'green' : 'neutral'}>{h.status}</Badge>} />)}
            </div>}
      </ResultView>
    </>
  );
}

export { formatCents };
