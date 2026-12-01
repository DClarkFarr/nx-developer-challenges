export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');
export const formatCents = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
