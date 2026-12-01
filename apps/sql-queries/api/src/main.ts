import { FORMS, NotImplementedError, type Form } from '@dc/challenge-kit';
import express from 'express';
import { registry, type Query } from './registry';
import { resetSeed } from './seed';

const PORT = Number(process.env['PORT'] ?? 3333);
const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ ok: true, solutions: process.env['SOLUTIONS'] === '1' }));

// Challenge board: probes each implementation to see whether it still throws "TODO".
app.get('/api/challenges', async (_req, res) => {
  const out = [];
  for (const e of registry) {
    const status: Record<Form, 'todo' | 'implemented' | 'error'> = { raw: 'todo', drizzle: 'todo' };
    for (const form of FORMS) {
      try {
        await e.run(form, {});
        status[form] = 'implemented';
      } catch (err) {
        status[form] = err instanceof NotImplementedError ? 'todo' : 'error';
      }
    }
    out.push({ slug: e.slug, id: e.id, title: e.title, level: e.level, blurb: e.blurb, status });
  }
  res.json(out);
});

app.get('/api/challenges/:slug', async (req, res) => {
  const entry = registry.find((e) => e.slug === req.params.slug);
  if (!entry) return void res.status(404).json({ message: 'Unknown challenge' });
  const form: Form = req.query['form'] === 'drizzle' ? 'drizzle' : 'raw';
  try {
    res.json(await entry.run(form, req.query as Query));
  } catch (err) {
    if (err instanceof NotImplementedError) {
      return void res.status(501).json({
        error: 'not_implemented',
        challenge: entry.id,
        title: entry.title,
        message: err.message,
        readme: `apps/sql-queries/api/src/challenges/${entry.id}/README.md`,
      });
    }
    console.error(err);
    res.status(500).json({ message: err instanceof Error ? err.message : String(err) });
  }
});

// Reset transient data (everything in this app) back to the seed state.
app.post('/api/admin/reset', async (req, res) => {
  await resetSeed({ hard: req.body?.hard === true });
  res.json({ ok: true });
});

await resetSeed(); // data is set up on every start
app.listen(PORT, () => console.log(`sql-queries api on http://localhost:${PORT} (data seeded)`));
