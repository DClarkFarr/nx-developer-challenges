import { Badge, Button, DataTable, PageHeader, Panel, Skeleton, Slot, formatCents, type Form, type ViewState } from '@dc/ui';
import { useCallback, useEffect, useState } from 'react';
import { placeOrder, runScenario, type ChallengeMeta, type ScenarioResult, type Variant } from './api';

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(4 - n);
const tone = (s: string) => (s === 'implemented' ? 'green' : 'amber');

export function Home({ board, onReset }: { board: ChallengeMeta[] | null; onReset: () => void }) {
  return (
    <>
      <section className="mb-10 rounded-3xl bg-gradient-to-br from-stone-900 to-emerald-900 p-10 text-white">
        <p className="text-sm font-medium text-emerald-200">sql-transactions · write-side SQL</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Welcome to Ledger Shop</h1>
        <p className="mt-3 max-w-xl text-emerald-100">
          Writes are where databases get hard: partial failures, races, retries, deadlocks. Checkout is a real page; every other
          challenge is a lab that runs a concurrent scenario against MySQL and tells you whether your code survived.
        </p>
        <Button variant="outline" className="mt-6 border-white/30 bg-white/10 text-white hover:bg-white/20" onClick={onReset}>Reset data</Button>
      </section>
      <PageHeader title="Challenges" blurb="Data resets on every API start. Some start as TODOs, others start with a bug you have to find." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(board ?? []).map((c) => (
          <a key={c.slug} href={`#/${c.slug}`} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between text-xs text-stone-400">
              <span>{c.id.slice(0, 2)}</span><span className="tracking-widest text-amber-500">{stars(c.level)}</span>
            </div>
            <h3 className="mt-2 font-medium">{c.title}</h3>
            <p className="mt-1 text-sm text-stone-500">{c.blurb}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {c.status ? (
                <>
                  <Badge tone={tone(c.status.raw)}>raw: {c.status.raw}</Badge>
                  <Badge tone={tone(c.status.drizzle)}>drizzle: {c.status.drizzle}</Badge>
                </>
              ) : (
                <Badge tone="red">starts buggy: find &amp; fix</Badge>
              )}
            </div>
          </a>
        ))}
        {board === null && [0, 1, 2].map((i) => <Skeleton key={i} />)}
      </div>
    </>
  );
}

/** A lab: runs the challenge's concurrent/failure scenario and shows pass/fail with the evidence. */
export function Lab({ meta, form }: { meta: ChallengeMeta | undefined; form: Form }) {
  const [result, setResult] = useState<ViewState<ScenarioResult> | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => setResult(null), [meta?.slug, form]);

  if (!meta) return <Skeleton />;
  const run = async () => {
    setRunning(true);
    setResult({ state: 'loading' });
    setResult(await runScenario(meta.slug, form));
    setRunning(false);
  };

  return (
    <>
      <PageHeader title={meta.title} blurb={meta.blurb} right={<Button disabled={running} onClick={run}>{running ? 'Running…' : result ? 'Run again' : 'Run scenario'}</Button>} />
      <p className="mb-6 text-sm text-stone-500">
        Instructions &amp; concepts: <code className="rounded bg-stone-100 px-1.5 py-0.5">apps/sql-transactions/api/src/challenges/{meta.id}/README.md</code>
        {' · '}editing <code className="rounded bg-stone-100 px-1.5 py-0.5">challenge.ts</code> ({form} form)
      </p>
      {result === null ? (
        <div className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500">
          Press <strong>Run scenario</strong> to fire the concurrent requests at MySQL.
        </div>
      ) : (
        <Slot result={result}>
          {(r) => (
            <div className="space-y-5">
              <div className={`rounded-2xl border p-5 ${r.passed ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
                <div className="flex items-center gap-3">
                  <Badge tone={r.passed ? 'green' : 'red'}>{r.passed ? 'PASSED' : 'FAILED'}</Badge>
                  <p className="text-sm font-medium">{r.summary}</p>
                </div>
              </div>
              <DataTable rows={r.rows} />
            </div>
          )}
        </Slot>
      )}
    </>
  );
}

/** Checkout: a real storefront page backed by challenge 01 (placeOrder). */
export function Checkout({ form }: { form: Form }) {
  const [variants, setVariants] = useState<Variant[] | null>(null);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ViewState<{ orderId: number; totalCents: number }> | null>(null);

  const load = useCallback(() => {
    fetch('/api/variants').then((r) => r.json()).then(setVariants).catch(() => setVariants([]));
  }, []);
  useEffect(load, [load]);

  const items = Object.entries(qty).filter(([, q]) => q > 0).map(([id, quantity]) => ({ variantId: Number(id), quantity }));
  const total = (variants ?? []).reduce((s, v) => s + v.priceCents * (qty[v.id] ?? 0), 0);

  const submit = async () => {
    setBusy(true);
    setOutcome(await placeOrder(form, items));
    setBusy(false);
    load();
  };

  return (
    <>
      <PageHeader title="Checkout" blurb="Choose quantities and place the order. Try ordering more than is in stock: nothing may be saved." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Panel>
          {variants === null ? <Skeleton /> : (
            <ul className="divide-y divide-stone-100">
              {variants.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-medium">{v.productName} <span className="text-stone-400">· {v.name}</span></p>
                    <p className="text-xs text-stone-500">{v.sku} · {formatCents(v.priceCents)} · {v.stock} in stock</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" className="px-2.5" onClick={() => setQty({ ...qty, [v.id]: Math.max(0, (qty[v.id] ?? 0) - 1) })}>−</Button>
                    <span className="w-6 text-center tabular-nums">{qty[v.id] ?? 0}</span>
                    <Button variant="outline" className="px-2.5" onClick={() => setQty({ ...qty, [v.id]: (qty[v.id] ?? 0) + 1 })}>+</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Order">
          <div className="flex items-center justify-between text-lg font-semibold"><span>Total</span><span>{formatCents(total)}</span></div>
          <Button className="mt-4 w-full" disabled={busy || items.length === 0} onClick={submit}>{busy ? 'Placing order…' : 'Place order'}</Button>
          {outcome && (
            <div className="mt-4">
              <Slot result={outcome}>
                {(o) => <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Order #{o.orderId} placed · {formatCents(o.totalCents)}</div>}
              </Slot>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
