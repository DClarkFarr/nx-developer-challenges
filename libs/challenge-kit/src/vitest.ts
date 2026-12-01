import { afterAll, beforeEach, describe } from 'vitest';
import type { Form } from './index';

/** Run the same assertions against the raw-SQL and Drizzle implementations of a challenge. */
export function describeForms<T>(title: string, impls: Record<Form, T>, body: (impl: T, form: Form) => void) {
  for (const form of ['raw', 'drizzle'] as const) {
    describe(`${title} [${form}]`, () => body(impls[form], form));
  }
}

/** Reset the app's seed data before every test and close the pool at the end. */
export function useSeedHooks(reset: () => Promise<void>, close: () => Promise<void>) {
  beforeEach(reset);
  afterAll(close);
}
