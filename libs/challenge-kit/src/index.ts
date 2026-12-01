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
