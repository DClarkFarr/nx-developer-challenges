import type { Form, ViewState } from '@dc/ui';

export type Plan = {
  tables: { table: string; access: string; key: string | null; usingIndex: boolean }[];
  filesort: boolean;
};

export type RunResult = {
  passed: boolean;
  summary: string;
  rows: { check: string; result: string; detail: string }[];
  metrics: { ms: number; rowsRead: number; queries: number };
  plans: Plan[];
  sample: Record<string, unknown>[];
};

export type ChallengeMeta = {
  slug: string; id: string; title: string; level: number; blurb: string;
  kind: 'add-the-index' | 'rewrite-the-query' | 'implement';
  status: Record<Form, 'todo' | 'implemented'> | null;
};

export type TableInfo = { name: string; approxRows: number; indexes: { indexName: string; cols: string; user: boolean }[] };

async function call<T>(path: string, method: 'GET' | 'POST', body?: unknown): Promise<ViewState<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
    });
    const data = await res.json();
    if (res.status === 501) return { state: 'todo', info: data };
    if (!res.ok) return { state: 'error', message: data.message ?? res.statusText };
    return { state: 'ok', data: data as T };
  } catch (e) {
    return { state: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

export const runChallenge = (slug: string, form: Form) => call<RunResult>(`/api/challenges/${slug}/run?form=${form}`, 'POST');
export const getTables = () => call<TableInfo[]>('/api/tables', 'GET');
export const resetData = () => call<{ ok: true }>('/api/admin/reset', 'POST');
