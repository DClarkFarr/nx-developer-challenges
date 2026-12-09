export class NotImplementedError extends Error {
  constructor(what: string) {
    super(`TODO: implement ${what}`);
    this.name = 'NotImplementedError';
  }
}

/** Placeholder body for starter files. */
export const todo = (what: string): never => {
  throw new NotImplementedError(what);
};

export class InsufficientStockError extends Error {
  variantId: number;
  constructor(variantId: number) {
    super(`Insufficient stock for variant ${variantId}`);
    this.name = 'InsufficientStockError';
    this.variantId = variantId;
  }
}

export type Form = 'raw' | 'drizzle';
export const FORMS: readonly Form[] = ['raw', 'drizzle'];

/** Async hook that concurrency challenges call at a marked point, so specs can widen race windows deterministically. */
export type Hook = () => Promise<void>;

/** True for a MySQL duplicate-key violation (Drizzle wraps the driver error in `cause`). */
export function isDuplicateKey(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code === 'ER_DUP_ENTRY' || err?.cause?.code === 'ER_DUP_ENTRY';
}
