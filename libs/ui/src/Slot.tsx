import type { ReactNode } from 'react';
import { ChallengeBanner } from './ChallengeBanner';
import { cn } from './cn';
import type { ViewState } from './challengeClient';

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('h-40 animate-pulse rounded-2xl bg-stone-200/70', className)} />
);

export const EmptyState = ({ text = 'Nothing to show.' }: { text?: string }) => (
  <div className="rounded-xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500">{text}</div>
);

/**
 * A region of a page whose content comes from one challenge. The surrounding layout always renders;
 * the slot shows a skeleton, the "challenge not implemented" banner, an error, an empty state, or the data.
 */
export function Slot<T>(props: {
  result: ViewState<T>;
  children: (data: T) => ReactNode;
  isEmpty?: (data: T) => boolean;
  emptyText?: string;
}) {
  const { result } = props;
  if (result.state === 'loading') return <Skeleton />;
  if (result.state === 'todo') return <ChallengeBanner title={result.info.title} message={result.info.message} readme={result.info.readme} />;
  if (result.state === 'error') {
    return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 font-mono text-sm text-rose-900">{result.message}</div>;
  }
  if (props.isEmpty?.(result.data)) return <EmptyState text={props.emptyText} />;
  return <>{props.children(result.data)}</>;
}
