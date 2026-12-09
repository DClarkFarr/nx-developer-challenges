import { Badge, Button, DataTable, PageHeader, Panel, Skeleton, Slot, type Form, type ViewState } from '@dc/ui';
import { useEffect, useState } from 'react';
import { getTables, runChallenge, type ChallengeMeta, type RunResult, type TableInfo } from './api';

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const KIND: Record<ChallengeMeta['kind'], string> = {
  'add-the-index': 'starts slow: add the index',
  'rewrite-the-query': 'starts slow: rewrite the query',
  implement: 'TODO: implement',
};
const tone = (s: string) => (s === 'implemented' ? 'green' : 'amber');
const flat = (r: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'object' && v !== null ? JSON.stringify(v) : v]));

export function Home({ board }: { board: ChallengeMeta[] | null }) {
  return (
    <>
      <section className="mb-10 rounded-3xl bg-gradient-to-br from-stone-900 to-sky-900 p-10 text-white">
        <p className="text-sm font-medium text-sky-200">sql-performance · large persistent tables</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Ledger Shop at scale</h1>
        <p className="mt-3 max-w-xl text-sky-100">
          A million order lines and a million logs. Every query here is <em>correct</em> and <em>slow</em>. Declare indexes, rewrite predicates and
          pre-aggregate until each lab reports <strong>PASSED</strong>. Speed is measured in rows read, so results never flake.
        </p>
        <p className="mt-3 text-sm text-sky-200">Data persists across restarts, and so do your indexes.</p>
      </section>
      <PageHeader title="Challenges" blurb="Edit the challenge file, then press Run in its lab. Your declared indexes are synced to the database on every run." />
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
                <Badge tone="amber">{KIND[c.kind]}</Badge>
              )}
            </div>
          </a>
        ))}
        {board === null && [0, 1, 2].map((i) => <Skeleton key={i} />)}
      </div>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-stone-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/** A lab: syncs your declared indexes, runs the query, shows pass/fail checks, measurements and EXPLAIN facts. */
export function Lab({ meta, form }: { meta: ChallengeMeta | undefined; form: Form }) {
  const [result, setResult] = useState<ViewState<RunResult> | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => setResult(null), [meta?.slug, form]);

  if (!meta) return <Skeleton />;
  const run = async () => {
    setRunning(true);
    setResult({ state: 'loading' });
    setResult(await runChallenge(meta.slug, form));
    setRunning(false);
  };

  return (
    <>
      <PageHeader title={meta.title} blurb={meta.blurb} right={<Button disabled={running} onClick={run}>{running ? 'Running…' : result ? 'Run again' : 'Run'}</Button>} />
      <p className="mb-6 text-sm text-stone-500">
        Instructions &amp; concepts: <code className="rounded bg-stone-100 px-1.5 py-0.5">apps/sql-performance/api/src/challenges/{meta.id}/README.md</code>
        {' · '}editing <code className="rounded bg-stone-100 px-1.5 py-0.5">challenge.ts</code> ({form} form)
      </p>
      {result === null ? (
        <div className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500">
          Press <strong>Run</strong>. Building indexes and aggregating a million rows can take several seconds.
        </div>
      ) : (
        <Slot result={result}>
          {(r) => (
            <div className="space-y-6">
              <div className={`rounded-2xl border p-5 ${r.passed ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
                <div className="flex items-center gap-3">
                  <Badge tone={r.passed ? 'green' : 'red'}>{r.passed ? 'PASSED' : 'FAILED'}</Badge>
                  <p className="text-sm font-medium">{r.summary}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <Metric label="Query time" value={`${r.metrics.ms} ms`} />
                <Metric label="Rows read" value={r.metrics.rowsRead.toLocaleString()} />
                <Metric label="Queries issued" value={String(r.metrics.queries)} />
              </div>
              <Panel title="Checks"><DataTable rows={r.rows} /></Panel>
              {r.plans.length > 0 && (
                <Panel title="EXPLAIN">
                  <DataTable
                    rows={r.plans.flatMap((p, i) =>
                      p.tables.map((t) => ({
                        query: i + 1, table: t.table, access: t.access, key: t.key ?? '(none)',
                        covering: t.usingIndex ? 'yes' : 'no', filesort: p.filesort ? 'yes' : 'no',
                      })),
                    )}
                  />
                  <p className="mt-3 text-xs text-stone-500">
                    <strong>access</strong>: ALL = full scan · range / ref / const = index · fulltext = FULLTEXT index. <strong>covering</strong> = “Using index”.
                  </p>
                </Panel>
              )}
              {r.sample.length > 0 && <Panel title="Sample result"><DataTable rows={r.sample.map(flat)} /></Panel>}
            </div>
          )}
        </Slot>
      )}
    </>
  );
}

/** Table sizes and the indexes that currently exist. Yours are the idx_* / ft_* ones. */
export function Tables() {
  const [state, setState] = useState<ViewState<TableInfo[]>>({ state: 'loading' });
  useEffect(() => { getTables().then(setState); }, []);
  return (
    <>
      <PageHeader title="Tables" blurb="Approximate row counts and the indexes on each table. Your indexes (idx_* / ft_*) are highlighted." />
      <Slot result={state}>
        {(tables) => (
          <div className="space-y-4">
            {tables.map((t) => (
              <Panel key={t.name} title={`${t.name} · ~${t.approxRows.toLocaleString()} rows`}>
                <div className="flex flex-wrap gap-2">
                  {t.indexes.map((i) => (
                    <Badge key={i.indexName} tone={i.user ? 'green' : 'neutral'}>{i.indexName} ({i.cols})</Badge>
                  ))}
                </div>
              </Panel>
            ))}
          </div>
        )}
      </Slot>
    </>
  );
}
