import { AppShell, Button, type Form, type NavItem } from '@dc/ui';
import { useCallback, useEffect, useState } from 'react';
import { resetData, type ChallengeMeta } from './api';
import { Checkout, Home, Lab } from './pages';

const NAV: { slug: string; label: string }[] = [
  { slug: 'place-order', label: 'Checkout' },
  { slug: 'oversell', label: 'Oversell' },
  { slug: 'optimistic', label: 'Optimistic' },
  { slug: 'upsert', label: 'Upsert' },
  { slug: 'payment', label: 'Payments' },
  { slug: 'deadlock', label: 'Deadlock' },
  { slug: 'queue', label: 'Queue' },
  { slug: 'snapshot', label: 'Snapshot' },
];

function useHash() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [hash, setHash] = useState(read);
  useEffect(() => {
    const on = () => setHash(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

function useStoredForm(): [Form, (f: Form) => void] {
  const [form, setForm] = useState<Form>(() => {
    try { return localStorage.getItem('form') === 'drizzle' ? 'drizzle' : 'raw'; } catch { return 'raw'; }
  });
  return [form, (f) => { setForm(f); try { localStorage.setItem('form', f); } catch { /* ignore */ } }];
}

export function App() {
  const route = useHash();
  const [form, setForm] = useStoredForm();
  const [board, setBoard] = useState<ChallengeMeta[] | null>(null);
  const [epoch, setEpoch] = useState(0);

  const loadBoard = useCallback(() => {
    fetch('/api/challenges').then((r) => r.json()).then(setBoard).catch(() => setBoard([]));
  }, []);
  useEffect(() => { loadBoard(); }, [route, loadBoard]); // re-probe on navigation so TODO badges update after you edit a file

  const reset = async () => {
    await resetData();
    setEpoch((e) => e + 1);
    loadBoard();
  };

  const nav: NavItem[] = NAV.map((n) => ({ href: `#/${n.slug}`, label: n.label, active: route === n.slug }));
  const actions = (
    <div className="flex items-center gap-2">
      <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5">
        {(['raw', 'drizzle'] as const).map((f) => (
          <button key={f} onClick={() => setForm(f)}
            className={`rounded-md px-3 py-1 text-xs font-medium ${form === f ? 'bg-stone-900 text-white' : 'text-stone-600'}`}>{f}</button>
        ))}
      </div>
      <Button variant="ghost" onClick={reset}>Reset</Button>
    </div>
  );

  const meta = board?.find((c) => c.slug === route);
  let page;
  if (route === 'place-order') page = <Checkout form={form} />;
  else if (NAV.some((n) => n.slug === route)) page = <Lab meta={meta} form={form} />;
  else page = <Home board={board} onReset={reset} />;

  return (
    <AppShell brand="Ledger Shop" nav={nav} actions={actions}>
      <div key={`${route}-${form}-${epoch}`}>{page}</div>
    </AppShell>
  );
}
