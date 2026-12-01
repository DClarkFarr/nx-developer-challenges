import type { ReactNode } from 'react';
import { cn } from './cn';

export type NavItem = { href: string; label: string; active?: boolean };

export function AppShell(props: { brand: string; nav: NavItem[]; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 antialiased">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
          <a href="#/" className="text-lg font-semibold tracking-tight">{props.brand}</a>
          <nav className="hidden flex-1 gap-1 overflow-x-auto md:flex">
            {props.nav.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className={cn(
                  'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium',
                  n.active ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100',
                )}
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">{props.actions}</div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">{props.children}</main>
    </div>
  );
}

export function PageHeader(props: { title: string; blurb?: string; right?: ReactNode }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
        {props.blurb && <p className="mt-1 max-w-2xl text-sm text-stone-500">{props.blurb}</p>}
      </div>
      {props.right}
    </div>
  );
}
