import type { Form } from '@dc/challenge-kit';
import { schema } from '@dc/db-core';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from './db';

export type { Form };

/* ------------------------------------------------------------------ measuring */

export type Logged = { sql: string; params: unknown[] };

/** What a challenge function receives: raw SQL and Drizzle, both bound to ONE measured connection. */
export type Ctx = {
  query: <T = RowDataPacket>(sql: string, params?: unknown[]) => Promise<T[]>;
  db: MySql2Database<typeof schema>;
};

export type Measured<T> = { result: T; ms: number; rowsRead: number; queries: Logged[] };

const HANDLERS = [
  'Handler_read_first', 'Handler_read_key', 'Handler_read_last', 'Handler_read_next',
  'Handler_read_prev', 'Handler_read_rnd', 'Handler_read_rnd_next',
];

/** Sum of the session's Handler_read_* counters = rows the storage engine handed to MySQL. */
async function handlerReads(conn: PoolConnection): Promise<number> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SHOW SESSION STATUS WHERE Variable_name IN (${HANDLERS.map((h) => `'${h}'`).join(',')})`,
  );
  return rows.reduce((sum, r) => sum + Number(r['Value']), 0);
}

/**
 * Runs `fn` on a dedicated connection and reports elapsed ms, "rows read" and every statement it issued.
 * Rows read is deterministic (unlike wall-clock time): a full scan of 400k orders reads ~400k, an index lookup reads a handful.
 */
export async function measure<T>(fn: (ctx: Ctx) => Promise<T>): Promise<Measured<T>> {
  const conn = await pool.getConnection();
  const queries: Logged[] = [];
  const ctx: Ctx = {
    query: async <R = RowDataPacket>(sql: string, params: unknown[] = []) => {
      queries.push({ sql, params });
      const [rows] = await conn.query(sql, params);
      return rows as unknown as R[];
    },
    db: drizzle({
      client: conn,
      schema,
      mode: 'default',
      logger: { logQuery: (sql: string, params: unknown[]) => void queries.push({ sql, params }) },
    }),
  };
  try {
    // reading the counters costs a few handler reads itself; measure that noise and subtract it
    const a0 = await handlerReads(conn);
    const a1 = await handlerReads(conn);
    const noise = a1 - a0;
    const t0 = performance.now();
    const result = await fn(ctx);
    const ms = performance.now() - t0;
    const b = await handlerReads(conn);
    return { result, ms, rowsRead: Math.max(0, b - a1 - noise), queries };
  } finally {
    conn.release();
  }
}

/* ------------------------------------------------------------------ EXPLAIN */

export type PlanFacts = {
  tables: { table: string; access: string; key: string | null; usingIndex: boolean }[];
  filesort: boolean;
};

function walk(node: unknown, facts: PlanFacts) {
  if (Array.isArray(node)) return void node.forEach((n) => walk(n, facts));
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  if (o['using_filesort'] === true) facts.filesort = true;
  if (typeof o['table_name'] === 'string' && typeof o['access_type'] === 'string') {
    facts.tables.push({
      table: o['table_name'],
      access: o['access_type'],
      key: typeof o['key'] === 'string' ? o['key'] : null,
      usingIndex: o['using_index'] === true,
    });
  }
  for (const v of Object.values(o)) walk(v, facts);
}

/** EXPLAIN every SELECT a challenge issued and boil the plans down to the facts the checks care about. */
export async function explainSelects(queries: Logged[], max = 6): Promise<PlanFacts[]> {
  const out: PlanFacts[] = [];
  for (const q of queries.filter((x) => /^\s*(select|with)\b/i.test(x.sql)).slice(0, max)) {
    try {
      const [rows] = await pool.query<RowDataPacket[]>(`EXPLAIN FORMAT=JSON ${q.sql}`, q.params);
      const raw = rows[0]?.['EXPLAIN'];
      const facts: PlanFacts = { tables: [], filesort: false };
      walk(typeof raw === 'string' ? JSON.parse(raw) : raw, facts);
      out.push(facts);
    } catch {
      /* a statement we cannot EXPLAIN is simply skipped */
    }
  }
  return out;
}

/* ------------------------------------------------------------------ index management */

const CREATE_RE = /CREATE\s+(?:FULLTEXT\s+)?INDEX\s+`?(\w+)`?\s+ON\s+`?(\w+)`?/i;

/** Drop every index named idx_* / ft_* (the ones challenges create). Built-in PK / FK / unique indexes are never touched. */
export async function dropUserIndexes(): Promise<number> {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET SESSION information_schema_stats_expiry = 0');
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT DISTINCT table_name AS t, index_name AS i FROM information_schema.statistics
        WHERE table_schema = DATABASE() AND (index_name LIKE 'idx\\_%' OR index_name LIKE 'ft\\_%')`,
    );
    for (const r of rows) await conn.query(`DROP INDEX \`${r['i']}\` ON \`${r['t']}\``);
    return rows.length;
  } finally {
    conn.release();
  }
}

/** Create the given indexes (DDL strings from a challenge's `indexes` export), then refresh table statistics. */
export async function applyIndexes(statements: string[]) {
  const tables = new Set<string>();
  for (const stmt of statements) {
    const m = CREATE_RE.exec(stmt);
    if (!m) throw new Error(`Only "CREATE [FULLTEXT] INDEX idx_name ON table (...)" statements are supported, got: ${stmt}`);
    if (!/^(idx|ft)_/.test(m[1]!)) throw new Error(`Index "${m[1]}" must be named idx_… (or ft_… for FULLTEXT) so the harness can manage it`);
    await pool.query(stmt);
    tables.add(m[2]!);
  }
  for (const t of tables) await pool.query(`ANALYZE TABLE \`${t}\``);
}

/** Declarative: afterwards the database has exactly the user indexes the challenge declares. */
export async function syncIndexes(statements: string[]) {
  await dropUserIndexes();
  await applyIndexes(statements);
}

/** Serialise runs: index changes and measurements must never interleave. */
let lock: Promise<unknown> = Promise.resolve();
export function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = lock.then(fn, fn);
  lock = next.catch(() => undefined);
  return next;
}

/* ------------------------------------------------------------------ scenario helpers */

export type Check = { check: string; ok: boolean; detail: string };
export type Outcome = {
  checks: Check[];
  sample: Record<string, unknown>[];
  plans: PlanFacts[];
  ms: number;
  rowsRead: number;
  queries: number;
};

export const check = (name: string, ok: boolean, detail: string): Check => ({ check: name, ok, detail });
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export async function outcome(measures: Measured<unknown>[], checks: Check[]): Promise<Outcome> {
  const queries = measures.flatMap((m) => m.queries);
  const first = measures[0]?.result;
  const sample = (Array.isArray(first) ? first : first ? [first] : []).slice(0, 8) as Record<string, unknown>[];
  return {
    checks,
    sample,
    plans: await explainSelects(queries),
    ms: measures.reduce((s, m) => s + m.ms, 0),
    rowsRead: measures.reduce((s, m) => s + m.rowsRead, 0),
    queries: queries.length,
  };
}

/** Next calendar day as YYYY-MM-DD. */
export const nextDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
