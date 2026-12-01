import { formatCents } from './cn';

const label = (k: string) => k.replace(/([A-Z])/g, ' $1');
const cell = (k: string, v: unknown) =>
  k.endsWith('Cents') && typeof v === 'number' ? formatCents(v) : v === null || v === undefined ? '—' : String(v);

export function DataTable<T extends object>({ rows, empty = 'No rows' }: { rows: T[]; empty?: string }) {
  if (rows.length === 0) {
    return <div className="rounded-xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500">{empty}</div>;
  }
  const cols = Object.keys(rows[0]);
  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
          <tr>{cols.map((c) => <th key={c} className="px-4 py-3 font-medium">{label(c)}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-stone-50">
              {cols.map((c) => <td key={c} className="px-4 py-3 tabular-nums">{cell(c, (r as Record<string, unknown>)[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
