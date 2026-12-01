# nx-developer-challenges

A local-only NX monorepo for practising real-world developer skills against a realistic e-commerce
domain (products, variants, orders, transactions, logs). Each **challenge app is independent**: its own
web + API, its own MySQL database, its own seed/reset rules. They share only libraries.

```
apps/
  sql-queries/{api,web}     ✅ read-side SQL (9 challenges, raw SQL + Drizzle forms)
  sql-transactions/         ⏳ rollback, row locking, optimistic updates, upserts, idempotency
  sql-performance/          ⏳ large tables: indexing, EXPLAIN, query-time budgets (persistent data)
  node-backend/             ⏳ cursor/JWT tokens, response caching, If-Match, rate limiting
  react-frontend/           ⏳ hooks, re-renders, optimistic UI, races
libs/
  db-core/        Drizzle base schema, createDb(url), seed framework (transient vs persistent tables)
  challenge-kit/  TODO errors, describeForms/useSeedHooks vitest helpers
  ui/             Tailwind storefront kit: AppShell, ProductGrid, CategoryPage/CategoryNav, OrderHistory,
                  ProductDetail, CartPanel, DataTable + Slot (loading / "challenge not implemented" / error)
                  and the shared challenge client (useChallenge)
```

## First run (sql-queries)

```bash
npm install                      # (or pnpm install)
npm run setup:sql-queries        # docker MySQL on :3307 + push schema to sqlq and sqlq_test
npm run dev:sql-queries          # API :3333 (seeds data on start) + web :4200
npm run challenge:sql-queries    # run all specs (they fail until you implement the TODOs)
```

Open http://localhost:4200. Each page is backed by one function that starts as `todo(...)`; the page
shows a "Challenge not implemented" banner until you implement it. Use the **raw / drizzle** switch in
the header to choose which form the pages call.

## Working on a challenge

Each folder `apps/sql-queries/api/src/challenges/NN-name/` has:

| file | purpose |
|---|---|
| `README.md` | the prompt, rules and hints |
| `challenge.ts` | **you edit this** (raw SQL form + Drizzle form) |
| `challenge.spec.ts` | vitest spec against real MySQL (`sqlq_test`), runs both forms |
| `solution.ts` | reference solution, don't peek |

```bash
npm run challenge:sql-queries -- 04-            # one challenge
npm run challenge:sql-queries:solutions         # sanity-check the reference solutions
SOLUTIONS=1 npm run dev:sql-queries             # run the whole storefront on the reference solutions
```

## Seed & reset model

`libs/db-core` seed spec marks tables **transient** (wiped + re-seeded on every app start, e.g. orders,
stock) or **persistent** (seeded once per `version`, tracked in `_seed_meta`, so your indexes survive;
used by `sql-performance`). In `sql-queries` everything is transient.

```bash
npm run reset:sql-queries         # re-seed transient data
npm run reset:sql-queries:hard    # wipe everything and re-seed
```
The header "Reset" button calls `POST /api/admin/reset`.

## Not yet verified

This scaffold was written without network access, so `npm install`, the TypeScript compiler, Docker and
the specs have **not been run**. Files were syntax-checked only. Expect to fix a few things on first run
(dependency versions in `package.json` are caret ranges chosen from memory).
