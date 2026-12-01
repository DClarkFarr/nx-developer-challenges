import { useEffect, useState } from 'react';

export type Form = 'raw' | 'drizzle';
export type TodoInfo = { challenge: string; title: string; message: string; readme?: string };
export type Result<T> =
  | { state: 'loading' }
  | { state: 'ok'; data: T }
  | { state: 'todo'; info: TodoInfo }
  | { state: 'error'; message: string };

export async function callChallenge<T>(slug: string, params: Record<string, string | number | undefined>, form: Form): Promise<Result<T>> {
  const qs = new URLSearchParams({ form });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  try {
    const res = await fetch(`/api/challenges/${slug}?${qs}`);
    const body = await res.json();
    if (res.status === 501) return { state: 'todo', info: body };
    if (!res.ok) return { state: 'error', message: body.message ?? res.statusText };
    return { state: 'ok', data: body as T };
  } catch (e) {
    return { state: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

export function useChallenge<T>(slug: string, params: Record<string, string | number | undefined>, form: Form, reloadKey = 0): Result<T> {
  const [result, setResult] = useState<Result<T>>({ state: 'loading' });
  const key = JSON.stringify([slug, params, form, reloadKey]);
  useEffect(() => {
    let cancelled = false;
    setResult({ state: 'loading' });
    callChallenge<T>(slug, params, form).then((r) => { if (!cancelled) setResult(r); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result;
}
