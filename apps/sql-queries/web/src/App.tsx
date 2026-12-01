import { AppShell, Button, type NavItem } from '@dc/ui';
import { useCallback, useEffect, useState } from 'react';
import type { Form } from './api';
import { Catalog, Home, Search, TablePage, type ChallengeMeta } from './pages';

const NAV: { slug: string; label: string }[] = [
  { slug: 'order-lines', label: 'Orders' },
  { slug: 'unsold-products', label: 'Unsold' },
  { slug: 'customer-revenue', label: 'Customers' },
  { slug: 'catalog', label: 'Catalog' },
  { slug: 'search', label: 'Search' },
  { slug: 'latest-orders', label: 'Latest' },
  { slug: 'categories', label: 'Categories' },
  { slug: 'best-sellers', label: 'Best sellers' },
  { slug: 'revenue', label: 'Revenue' },
];

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash.replace(/^#\/?/, ''));
  useEffect(() => {
    const on = () => setHash(window.location.hash.replace(/^#\/?/, ''));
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
  const [epoch, setEpoch] = useState(0); // bump to remount pages after a reset

  const loadBoard = useCallback(() => {
    fetch('/api/challenges').then((r) => r.json()).then(setBoard).catch(() => setBoard([]));
  }, []);
  useEffect(() => { if (route === '') loadBoard(); }, [route, loadBoard]);

  const reset = async () => {
    await fetch('/api/admin/reset', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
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

  let page;
  switch (route) {
    case 'order-lines': page = <TablePage slug="order-lines" title="Paid orders" blurb="One row per line item of every paid order." form={form} />; break;
    case 'unsold-products': page = <TablePage slug="unsold-products" title="Unsold products" blurb="Products that have never appeared in any order." form={form} />; break;
    case 'customer-revenue': page = <TablePage slug="customer-revenue" title="Customer revenue" blurb="Net of succeeded charges and refunds, including customers with no orders." form={form} />; break;
    case 'catalog': page = <Catalog form={form} />; break;
    case 'search': page = <Search form={form} />; break;
    case 'latest-orders': page = <TablePage slug="latest-orders" title="Latest order per customer" blurb="The most recent order of each customer." form={form} />; break;
    case 'categories': page = <TablePage slug="categories" title="Category tree" blurb="Everything under Apparel, with depth." form={form} params={{ rootId: 1 }} />; break;
    case 'best-sellers': page = <TablePage slug="best-sellers" title="Best sellers" blurb="Top 2 variants per category by units sold (cancelled orders ignored)." form={form} />; break;
    case 'revenue': page = <TablePage slug="revenue" title="Monthly revenue" blurb="Read from the v_monthly_revenue view." form={form} />; break;
    default: page = <Home board={board} onReset={reset} />;
  }

  return (
    <AppShell brand="Query Shop" nav={nav} actions={actions}>
      <div key={`${route}-${form}-${epoch}`}>{page}</div>
    </AppShell>
  );
}
