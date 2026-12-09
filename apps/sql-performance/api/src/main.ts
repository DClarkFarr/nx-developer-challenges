import { FORMS, NotImplementedError, type Form } from '@dc/challenge-kit';
import express from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from './db';
import { serial } from './perf';
import { registry, runEntry, type Entry } from './registry';
import { resetSeed, resetState } from './seed';

const PORT = Number(process.env['PORT'] ?? 3360);
const app = express();
app.use(express.json());

const formOf = (v: unknown): Form => (v === 'drizzle' ? 'drizzle' : 'raw');
const todoBody = (e: Entry, err: NotImplementedError) => ({
  error: 'not_implemented',
  challenge: e.id,
  title: e.title,
  message: err.message,
  readme: `apps/sql-performance/api/src/challenges/${e.id}/README.md`,
});

app.get('/api/health', (_req, res) => void res.json({ ok: true, solutions: process.env['SOLUTIONS'] === '1' }));

// Challenge board. Most challenges start as working-but-slow code (status null); "implement" ones are probed for the TODO.
app.get('/api/challenges', async (_req, res) => {
  const out = [];
  for (const e of registry) {
    let status: Record<Form, 'todo' | 'implemented'> | null = null;
    if (e.probe) {
      status = { raw: 'implemented', drizzle: 'implemented' };
      const mod = await e.load();
      for (const form of FORMS) {
        try {
          await e.probe(mod, form);
        } catch (err) {
          if (err instanceof NotImplementedError) status[form] = 'todo';
        }
      }
    }
    out.push({ slug: e.slug, id: e.id, title: e.title, level: e.level, blurb: e.blurb, kind: e.kind, status });
  }
  res.json(out);
});

// Runs the challenge scenario: syncs YOUR declared indexes, measures the query, reports checks + EXPLAIN facts.
app.post('/api/challenges/:slug/run', async (req, res) => {
  const entry = registry.find((e) => e.slug === req.params.slug);
  if (!entry) return void res.status(404).json({ message: 'Unknown challenge' });
  try {
    res.json(await runEntry(entry, formOf(req.query['form'])));
  } catch (err) {
    if (err instanceof NotImplementedError) return void res.status(501).json(todoBody(entry, err));
    console.error(err);
    res.status(500).json({ message: err instanceof Error ? err.message : String(err) });
  }
});

// Table sizes + the indexes that currently exist (yours are the idx_* / ft_* ones)
app.get('/api/tables', async (_req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET SESSION information_schema_stats_expiry = 0');
    const [tables] = await conn.query<RowDataPacket[]>(
      `SELECT table_name AS name, table_rows AS approxRows FROM information_schema.tables
        WHERE table_schema = DATABASE() AND table_name NOT LIKE '\\_%' ORDER BY table_rows DESC`,
    );
    const [indexes] = await conn.query<RowDataPacket[]>(
      `SELECT table_name AS tableName, index_name AS indexName, GROUP_CONCAT(column_name ORDER BY seq_in_index) AS cols
         FROM information_schema.statistics WHERE table_schema = DATABASE() GROUP BY table_name, index_name`,
    );
    res.json(
      tables.map((t) => ({
        name: t['name'],
        approxRows: Number(t['approxRows']),
        indexes: indexes
          .filter((i) => i['tableName'] === t['name'])
          .map((i) => ({ indexName: i['indexName'], cols: i['cols'], user: /^(idx|ft)_/.test(String(i['indexName'])) })),
      })),
    );
  } finally {
    conn.release();
  }
});

// Drop your indexes + clear summary tables. { "hard": true } also regenerates the big tables (slow).
app.post('/api/admin/reset', async (req, res) => {
  await serial(() => resetState({ hard: req.body?.hard === true }));
  res.json({ ok: true });
});

// Big tables persist across restarts (seeded once per version); only the small transient tables are cleared.
console.log('sql-performance: checking data (the first run generates ~2.5M rows, which takes a minute or two)…');
await resetSeed();
app.listen(PORT, () => console.log(`sql-performance api on http://localhost:${PORT} (large tables ready)`));
