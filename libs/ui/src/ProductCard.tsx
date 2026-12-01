import type { ReactNode } from 'react';
import { formatCents } from './cn';

const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export function ProductCard(props: { name: string; subtitle?: string; priceCents?: number; badge?: ReactNode; href?: string }) {
  const h = hue(props.name);
  const card = (
    <article className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md">
      <div
        className="aspect-[4/3]"
        style={{ background: `linear-gradient(135deg, hsl(${h} 70% 90%), hsl(${(h + 40) % 360} 60% 80%))` }}
      />
      <div className="space-y-1 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium text-stone-900">{props.name}</h3>
          {props.badge}
        </div>
        {props.subtitle && <p className="text-xs text-stone-500">{props.subtitle}</p>}
        {props.priceCents != null && <p className="pt-1 text-sm font-semibold">{formatCents(props.priceCents)}</p>}
      </div>
    </article>
  );
  return props.href ? <a href={props.href} className="block">{card}</a> : card;
}
