import { useState, type ReactNode } from 'react';
import { Badge } from './Badge';
import { Button } from './Button';
import { PageHeader } from './AppShell';
import { cn, formatCents } from './cn';
import { ProductCard } from './ProductCard';

/** Titled white card, for admin-style sections. */
export function Panel(props: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border border-stone-200 bg-white p-5 shadow-sm', props.className)}>
      {props.title && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">{props.title}</h2>}
      {props.children}
    </section>
  );
}

export type GridItem = { key: string | number; name: string; subtitle?: string; priceCents?: number; badge?: ReactNode; href?: string };

export function ProductGrid({ items }: { items: GridItem[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((i) => <ProductCard key={i.key} name={i.name} subtitle={i.subtitle} priceCents={i.priceCents} badge={i.badge} href={i.href} />)}
    </div>
  );
}

export type CategoryNode = { id: number; name: string; depth: number };

export function CategoryNav(props: { nodes: CategoryNode[]; activeId?: number; onSelect?: (id: number) => void }) {
  return (
    <ul className="space-y-0.5 text-sm">
      {props.nodes.map((n) => (
        <li key={n.id} style={{ paddingLeft: n.depth * 14 }}>
          <button
            onClick={() => props.onSelect?.(n.id)}
            className={cn('w-full rounded-md px-2 py-1 text-left', n.id === props.activeId ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-100')}
          >
            {n.depth > 0 && <span className="mr-1 text-stone-400">└</span>}{n.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Sidebar + main layout used by catalog-style pages. Both regions are slots for challenge-backed content. */
export function CategoryPage(props: { title: string; blurb?: string; sidebarTitle?: string; sidebar?: ReactNode; toolbar?: ReactNode; children: ReactNode }) {
  return (
    <>
      <PageHeader title={props.title} blurb={props.blurb} />
      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        {props.sidebar !== undefined && (
          <aside>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-400">{props.sidebarTitle ?? 'Browse'}</h2>
            {props.sidebar}
          </aside>
        )}
        <div className={props.sidebar === undefined ? 'lg:col-span-2' : ''}>
          {props.toolbar && <div className="mb-6">{props.toolbar}</div>}
          {props.children}
        </div>
      </div>
    </>
  );
}

export type OrderSummary = { id: number; customer?: string; status?: string; lines: { sku: string; quantity: number; priceCents?: number }[] };

export function OrderHistory({ orders }: { orders: OrderSummary[] }) {
  return (
    <div className="space-y-4">
      {orders.map((o) => (
        <article key={o.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <header className="flex items-center justify-between">
            <div>
              <h3 className="font-medium">Order #{o.id}</h3>
              {o.customer && <p className="text-xs text-stone-500">{o.customer}</p>}
            </div>
            {o.status && <Badge tone="green">{o.status}</Badge>}
          </header>
          <ul className="mt-3 divide-y divide-stone-100 text-sm">
            {o.lines.map((l, i) => (
              <li key={i} className="flex justify-between py-2">
                <span className="font-mono text-stone-700">{l.sku}</span>
                <span className="tabular-nums text-stone-500">
                  × {l.quantity}{l.priceCents !== undefined && ` · ${formatCents(l.priceCents * l.quantity)}`}
                </span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

export type DetailVariant = { id: number; sku: string; name: string; priceCents: number; stock: number };

export function ProductDetail(props: { name: string; description?: string; variants: DetailVariant[]; onAdd?: (variantId: number) => void }) {
  const [selected, setSelected] = useState(props.variants[0]?.id);
  const v = props.variants.find((x) => x.id === selected);
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="aspect-square rounded-3xl bg-gradient-to-br from-indigo-100 to-rose-100" />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{props.name}</h1>
        {props.description && <p className="mt-2 text-stone-500">{props.description}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {props.variants.map((x) => (
            <button key={x.id} onClick={() => setSelected(x.id)} disabled={x.stock === 0}
              className={cn('rounded-lg border px-3 py-1.5 text-sm disabled:line-through disabled:opacity-40',
                x.id === selected ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 hover:bg-stone-100')}>
              {x.name}
            </button>
          ))}
        </div>
        {v && (
          <>
            <p className="mt-5 text-xl font-semibold">{formatCents(v.priceCents)}</p>
            <p className="text-xs text-stone-500">{v.stock > 0 ? `${v.stock} in stock` : 'Out of stock'}</p>
            <Button className="mt-5" disabled={v.stock === 0} onClick={() => props.onAdd?.(v.id)}>Add to cart</Button>
          </>
        )}
      </div>
    </div>
  );
}

export type CartLine = { key: string | number; name: string; quantity: number; priceCents: number };

export function CartPanel(props: { lines: CartLine[]; onCheckout?: () => void; busy?: boolean }) {
  const total = props.lines.reduce((s, l) => s + l.priceCents * l.quantity, 0);
  return (
    <Panel title="Cart">
      {props.lines.length === 0 ? <p className="text-sm text-stone-500">Your cart is empty.</p> : (
        <ul className="divide-y divide-stone-100 text-sm">
          {props.lines.map((l) => (
            <li key={l.key} className="flex justify-between py-2">
              <span>{l.name} <span className="text-stone-400">× {l.quantity}</span></span>
              <span className="tabular-nums">{formatCents(l.priceCents * l.quantity)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex items-center justify-between">
        <span className="font-semibold">{formatCents(total)}</span>
        <Button disabled={props.busy || props.lines.length === 0} onClick={props.onCheckout}>{props.busy ? 'Placing order…' : 'Checkout'}</Button>
      </div>
    </Panel>
  );
}
