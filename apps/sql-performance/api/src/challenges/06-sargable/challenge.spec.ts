import { FORMS } from '@dc/challenge-kit';
import { describe, expect, it } from 'vitest';
import { scenario } from './scenario';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describe.each(FORMS)('06 sargable [%s]', (form) => {
  it('is correct and uses the index', async () => {
    const o = await scenario(mod, form);
    expect(o.checks.filter((c) => !c.ok).map((c) => `${c.check}: ${c.detail}`)).toEqual([]);
  });
});
