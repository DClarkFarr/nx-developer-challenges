# nx-developer-challenges

A local-only NX monorepo for practising real-world developer skills against a realistic e-commerce
domain (products, variants, orders, transactions, logs). Each **challenge app is independent**: its own
web + API, its own MySQL database, its own seed/reset rules. They share only libraries.

```
apps/
  shop/{api,web}            ✅ COMPLETE reference store: register/login, cart, checkout, orders (no TODOs)
  sql-queries/{api,web}     ✅ read-side SQL (9 challenges, raw SQL + Drizzle forms)
  sql-transactions/{api,web} ✅ write-side SQL (8 challenges: rollback, locking, optimistic, upsert, idempotency, deadlock, SKIP LOCKED, isolation)
  sql-performance/{api,web} ✅ large persistent tables (1M order lines/logs): indexing, EXPLAIN, N+1, summary tables (8 challenges)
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

## Ports & databases

| App | API | Web | Database |
|---|---|---|---|
| sql-queries | 3333 | 4200 | `sqlq` |
| shop (finished reference store) | 3340 | 4210 | `shop` |
| sql-transactions | 3350 | 4220 | `sqltx` |
| sql-performance | 3360 | 4230 | `sqlperf` |
| node-backend (planned) | 3370 | 4240 | `nodeb` |
| react-frontend (planned) | 3380 | 4250 | — |

Each app also has a `*_test` database used only by its specs.

## sql-transactions (write-side SQL)

```bash
npm run setup:sql-transactions     # create + migrate sqltx / sqltx_test
npm run dev:sql-transactions       # API :3350 (reseeds on every start) + web :4220
npm run challenge:sql-transactions -- 02-          # run one challenge's spec
npm run challenge:sql-transactions:solutions       # check the reference solutions
```

Checkout is a real page backed by challenge 01. Every other challenge is a **lab** page: it fires a concurrent
scenario (e.g. 8 buyers for 2 items) at MySQL and shows PASSED/FAILED with the evidence. Four challenges start as
TODOs (01 place order, 03 optimistic update, 04 upsert, 05 idempotent payment). Four **start with a bug you must find
and fix** (02 oversell, 06 deadlock, 07 SKIP LOCKED queue, 08 snapshot read). Each README opens with the concepts.

## sql-performance (large tables, indexing, query tuning)

```bash
npm run setup:sql-performance      # create + migrate sqlperf / sqlperf_test
npm run dev:sql-performance        # API :3360 + web :4230. FIRST start generates ~2.5M rows (a minute or two); later starts are instant
npm run challenge:sql-performance -- 02-           # run one challenge's spec (first run seeds sqlperf_test: ~600k rows)
npm run challenge:sql-performance:solutions        # check the reference solutions
npm run reset:sql-performance                      # drop your indexes + clear summary table (big tables kept)
npm run reset:sql-performance:hard                 # regenerate every large table
```

Data here is **persistent**: it is generated once (set-based `INSERT … SELECT`, tracked in `_seed_meta`) and survives
restarts, so your indexes survive too. Every challenge starts **correct but slow** (except 07, a TODO). You fix it by
declaring indexes in the `indexes` array of `challenge.ts` (names must start `idx_`/`ft_`; each Run syncs the database to
exactly what you declare) and/or rewriting the query. Speed is judged by **rows read** (`Handler_read_*`), not wall-clock time,
so results are deterministic; the lab page also shows milliseconds and the `EXPLAIN` facts (access type, key, covering, filesort).
Challenges: 01 missing index · 02 column order · 03 covering index · 04 FULLTEXT search · 05 N+1 · 06 sargable predicates ·
07 summary table · 08 index budget (2 queries, ≤ 2 indexes).

## The working shop (apps/shop)

A finished e-commerce site you can actually use, and the reference backend that later apps
(react-frontend, node-backend, sql-transactions) build on or consume.

```bash
npm run setup:shop      # creates + migrates the `shop` / `shop_test` databases
npm run dev:shop        # API :3340 + web :4210. Data is kept between restarts; seeded only when empty
npm run reset:shop      # wipe + reseed (or start with RESET_DATA=1)
npm run test:shop       # specs: auth, cart, checkout rollback, idempotency, oversell race
```

Demo login: `ada@example.com` / `password123`, or register. The dev database has ~150 generated products
(12 per page → many pages), so pagination, search and category filters are real.

| Endpoint | |
|---|---|
| `POST /api/auth/register`, `/login`, `/logout`, `GET /api/me` | scrypt-hashed passwords, opaque bearer sessions (only the token's SHA-256 is stored) |
| `GET /api/categories`, `/products?limit&cursor&categoryId&q`, `/products/:id` | public; keyset pagination |
| `GET/POST/PATCH/DELETE /api/cart…` | per-customer cart, atomic upsert |
| `POST /api/checkout` (+ `Idempotency-Key` header) | ONE DB transaction: lock variants `FOR UPDATE` in id order → check stock → decrement → charge → order + items + transaction + log → clear cart. Any failure rolls back everything. Card `4000 0000 0000 0002` is declined. |
| `GET /api/orders`, `/orders/:id` | the logged-in customer's orders |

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

> After pulling these changes re-run `npm run setup:sql-queries`: the shared schema gained
> `customers.password_hash`, `carts`, `cart_items` and `sessions`.
>
> **Seed profiles:** the running apps use the `dev` profile (hand-made rows + generated bulk data). Specs set
> `SEED_PROFILE=test` and see only the small deterministic rows their assertions are written against.

## Not yet verified

This scaffold was written without network access, so `npm install`, the TypeScript compiler, Docker and
the specs have **not been run**. Files were syntax-checked only. Expect to fix a few things on first run
(dependency versions in `package.json` are caret ranges chosen from memory).


## USE Docker MYSQL
`docker compose exec mysql mysql -uroot -proot sqlq`