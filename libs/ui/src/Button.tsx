import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'ghost' };

export function Button({ variant = 'primary', className, ...props }: Props) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50',
        variant === 'primary' && 'bg-stone-900 text-white hover:bg-stone-700',
        variant === 'outline' && 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100',
        variant === 'ghost' && 'text-stone-600 hover:bg-stone-100',
        className,
      )}
      {...props}
    />
  );
}
