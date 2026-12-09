import type { Form, ViewState } from '@dc/ui';

export type ScenarioResult = { passed: boolean; summary: string; rows: Record<string, unknown>[] };

export type ChallengeMeta = {
  slug: string; id: string; title: string; level: number; blurb: string;
  kind: 'implement' | 'fix-the-bug';
  status: Record<Form, 'todo' | 'implemented'> | null;
};

export type Variant = { id: number; sku: string; name: string; productName: string; priceCents: number; stock: number; version: number };

async function post<T>(path: string, body?: unknown): Promise<ViewState<T>> {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });
    const data = await res.json();
    if (res.status === 501) return { state: 'todo', info: data };
    if (!res.ok) return { state: 'error', message: data.message ?? res.statusText };
    return { state: 'ok', data: data as T };
  } catch (e) {
    return { state: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

export const runScenario = (slug: string, form: Form) => post<ScenarioResult>(`/api/challenges/${slug}/run?form=${form}`);
export const placeOrder = (form: Form, items: { variantId: number; quantity: number }[]) =>
  post<{ orderId: number; totalCents: number }>(`/api/orders?form=${form}`, { customerId: 1, items });
export const resetData = () => post<{ ok: true }>('/api/admin/reset');
