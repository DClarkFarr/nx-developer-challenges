import { FORMS } from '@dc/challenge-kit';
import { describe, expect, it } from 'vitest';
import { scenario } from './scenario';

const mod = process.env['SOLUTIONS'] ? await import('./solution') : await import('./challenge');

describe.each(FORMS)('07 summary table [%s]', (form) => {
  it('rebuilds and answers from the summary', async () => {
    const o = await scenario(mod, form);
    expect(o.checks.filter((c) => !c.ok).map((c) => `${c.check}: ${c.detail}`)).toEqual([]);
  });
});
