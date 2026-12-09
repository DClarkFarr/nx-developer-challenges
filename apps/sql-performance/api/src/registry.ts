import type { Form } from '@dc/challenge-kit';
import { scenario as s01 } from './challenges/01-missing-index/scenario';
import { scenario as s02 } from './challenges/02-column-order/scenario';
import { scenario as s03 } from './challenges/03-covering-index/scenario';
import { scenario as s04 } from './challenges/04-fulltext-search/scenario';
import { scenario as s05 } from './challenges/05-n-plus-one/scenario';
import { scenario as s06 } from './challenges/06-sargable/scenario';
import { scenario as s07 } from './challenges/07-summary-table/scenario';
import { scenario as s08 } from './challenges/08-index-budget/scenario';
import { serial, type Outcome, type PlanFacts } from './perf';

export type Kind = 'add-the-index' | 'rewrite-the-query' | 'implement';

export type Entry = {
  slug: string;
  id: string;
  title: string;
  level: 1 | 2 | 3;
  kind: Kind;
  blurb: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  load: () => Promise<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  scenario: (mod: any, form: Form) => Promise<Outcome>;
  /** for "implement" challenges: does this form still throw the TODO error? (throws NotImplementedError if so) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  probe?: (mod: any, form: Form) => Promise<unknown>;
};

// SOLUTIONS=1 runs the whole app on the reference solutions
const sol = process.env['SOLUTIONS'] === '1';

export const registry: Entry[] = [
  {
    slug: 'missing-index', id: '01-missing-index', title: 'The missing index', level: 1, kind: 'add-the-index',
    blurb: 'A time-window query scans 400k orders. Declare the index that fixes it.',
    load: () => (sol ? import('./challenges/01-missing-index/solution') : import('./challenges/01-missing-index/challenge')),
    scenario: s01,
  },
  {
    slug: 'column-order', id: '02-column-order', title: 'Column order matters', level: 2, kind: 'add-the-index',
    blurb: 'Newest refunded orders: (status, created_at) vs (created_at, status), and filesort.',
    load: () => (sol ? import('./challenges/02-column-order/solution') : import('./challenges/02-column-order/challenge')),
    scenario: s02,
  },
  {
    slug: 'covering-index', id: '03-covering-index', title: 'Covering index', level: 2, kind: 'add-the-index',
    blurb: 'Top spenders: answer from the index alone, no table lookups.',
    load: () => (sol ? import('./challenges/03-covering-index/solution') : import('./challenges/03-covering-index/challenge')),
    scenario: s03,
  },
  {
    slug: 'fulltext-search', id: '04-fulltext-search', title: 'Search without scanning', level: 3, kind: 'rewrite-the-query',
    blurb: 'LIKE \'%word%\' can\'t use a B-tree. Move to FULLTEXT + MATCH … AGAINST.',
    load: () => (sol ? import('./challenges/04-fulltext-search/solution') : import('./challenges/04-fulltext-search/challenge')),
    scenario: s04,
  },
  {
    slug: 'n-plus-one', id: '05-n-plus-one', title: 'The N+1 query', level: 2, kind: 'rewrite-the-query',
    blurb: 'One query per order. Get the same answer in two queries at most.',
    load: () => (sol ? import('./challenges/05-n-plus-one/solution') : import('./challenges/05-n-plus-one/challenge')),
    scenario: s05,
  },
  {
    slug: 'sargable', id: '06-sargable', title: 'Sargable predicates', level: 2, kind: 'rewrite-the-query',
    blurb: 'The index exists, but DATE(created_at) = ? ignores it. Rewrite the predicate.',
    load: () => (sol ? import('./challenges/06-sargable/solution') : import('./challenges/06-sargable/challenge')),
    scenario: s06,
  },
  {
    slug: 'summary-table', id: '07-summary-table', title: 'Pre-aggregate with a summary table', level: 3, kind: 'implement',
    blurb: 'Roll 1M order lines into day × variant totals; make the dashboard query read ≤ 100 rows.',
    load: () => (sol ? import('./challenges/07-summary-table/solution') : import('./challenges/07-summary-table/challenge')),
    scenario: s07,
    probe: (mod, form) => (form === 'raw' ? mod.variantRevenueRaw(null, 1, '2025-01-01', '2025-01-02') : mod.variantRevenueDrizzle(null, 1, '2025-01-01', '2025-01-02')),
  },
  {
    slug: 'index-budget', id: '08-index-budget', title: 'Two queries, two indexes', level: 3, kind: 'add-the-index',
    blurb: 'Serve a timeline query and a daily report on 1M logs with at most 2 indexes.',
    load: () => (sol ? import('./challenges/08-index-budget/solution') : import('./challenges/08-index-budget/challenge')),
    scenario: s08,
  },
];

export type RunResult = {
  passed: boolean;
  summary: string;
  rows: { check: string; result: string; detail: string }[];
  metrics: { ms: number; rowsRead: number; queries: number };
  plans: PlanFacts[];
  sample: Record<string, unknown>[];
};

/** Run one challenge's scenario (serialised: index changes must never interleave). */
export function runEntry(e: Entry, form: Form): Promise<RunResult> {
  return serial(async () => {
    const mod = await e.load();
    const o = await e.scenario(mod, form);
    const failed = o.checks.find((c) => !c.ok);
    return {
      passed: !failed,
      summary: failed ? `${failed.check}: ${failed.detail}` : 'All checks passed.',
      rows: o.checks.map((c) => ({ check: c.check, result: c.ok ? 'pass' : 'FAIL', detail: c.detail })),
      metrics: { ms: Math.round(o.ms), rowsRead: o.rowsRead, queries: o.queries },
      plans: o.plans,
      sample: o.sample,
    };
  });
}
