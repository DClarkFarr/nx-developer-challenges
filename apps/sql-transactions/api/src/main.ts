import { FORMS, InsufficientStockError, NotImplementedError, type Form } from '@dc/challenge-kit';
import express from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from './db';
import { placeOrderFor, registry, type Entry } from './registry';
import { resetSeed } from './seed';

const PORT = Number(process.env['PORT'] ?? 3350);
const app = express();
app.use(express.json());

const formOf = (v: unknown): Form => (v === 'drizzle' ? 'drizzle' : 'raw');
const todoBody = (e: Entry, err: NotImplementedError) => ({
  error: 'not_implemented',
  challenge: e.id,
  title: e.title,
  message: err.message,
  readme: `apps/sql-transactions/api/src/challenges/${e.id}/README.md`,
});

app.get('/api/health', (_req, res) => void res.json({ ok: true, solutions: process.env['SOLUTIONS'] === '1' }));

// Challenge board. "implement" challenges are probed (does it still throw TODO?); "fix-the-bug" ones start working-but-wrong.
app.get('/api/challenges', async (_req, res) => {
  const out = [];
  for (const e of registry) {
    let status: Record<Form, 'todo' | 'implemented'> | null = null;
    if (e.probe) {
      status = { raw: 'implemented', drizzle: 'implemented' };
      for (const form of FORMS) {
        try {
          await e.probe(form);
        } catch (err) {
          if (err instanceof NotImplementedError) status[form] = 'todo';
        }
      }
    }
    out.push({ slug: e.slug, id: e.id, title: e.title, level: e.level, blurb: e.blurb, kind: e.kind, status });
  }
  res.json(out);
});

app.post('/api/challenges/:slug/run', async (req, res) => {
  const entry = registry.find((e) => e.slug === req.params.slug);
  if (!entry) return void res.status(404).json({ message: 'Unknown challenge' });
  try {
    res.json(await entry.scenario(formOf(req.query['form'])));
  } catch (err) {
    if (err instanceof NotImplementedError) return void res.status(501).json(todoBody(entry, err));
    console.error(err);
    res.status(500).json({ message: err instanceof Error ? err.message : String(err) });
  }
});

// ---- the storefront-facing endpoints ----
app.get('/api/variants', async (_req, res) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT v.id, v.sku, v.name, v.price_cents AS priceCents, v.stock, v.version, p.name AS productName
       FROM variants v JOIN products p ON p.id = v.product_id ORDER BY v.id`,
  );
  res.json(rows);
});

// Checkout page → challenge 01
app.post('/api/orders', async (req, res) => {
  const entry = registry.find((e) => e.slug === 'place-order')!;
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  try {
    res.status(201).json(await placeOrderFor(formOf(req.query['form']), Number(req.body?.customerId ?? 1), items));
  } catch (err) {
    if (err instanceof NotImplementedError) return void res.status(501).json(todoBody(entry, err));
    if (err instanceof InsufficientStockError) return void res.status(409).json({ error: 'insufficient_stock', message: err.message });
    res.status(400).json({ error: 'bad_request', message: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/admin/reset', async (_req, res) => {
  await resetSeed();
  res.json({ ok: true });
});

await resetSeed(); // these challenges mutate stock/orders/payments → fresh data on every start
app.listen(PORT, () => console.log(`sql-transactions api on http://localhost:${PORT} (data seeded)`));
