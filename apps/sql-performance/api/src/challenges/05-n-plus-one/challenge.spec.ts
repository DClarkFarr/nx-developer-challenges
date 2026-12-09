import { FORMS } from '@dc/challenge-kit';
import { describe, expect, it } from 'vitest';
import { scenario } from './scenario';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describe.each(FORMS)('05 n+1 [%s]', (form) => {
  it('is correct with at most 2 queries', async () => {
    const o = await scenario(mod, form);
    expect(o.checks.filter((c) => !c.ok).map((c) => `${c.check}: ${c.detail}`)).toEqual([]);
  });
});
