# 09 · Monthly revenue view  ★★☆

**Topic:** views, `CREATE OR REPLACE`, idempotent DDL, reporting queries · **Page:** Revenue

## Concepts

**A view is a saved `SELECT` with a name.** It stores no data: every time you query `v_monthly_revenue`, MySQL
runs the underlying query against the current tables. So a view is always up to date.

Why use one:
- **Reuse & consistency:** the business rule ("revenue = paid + shipped orders") lives in one place.
- **Simpler queries & permissions:** callers select from a flat name; you can grant access to the view
  and not the underlying tables.
- **Stable interface:** change the internals without changing callers (keep the column names).

Limits to know:
- A view is **not** a cache: complex views are as slow as their query. For expensive reports you materialize
  into a summary table you refresh (MySQL has no built-in materialized views).
- Simple views (single table, no aggregates) are updatable; aggregated ones (like this) are read-only.
- Indexes belong on the underlying tables; views can't have their own.

**DDL basics:**
- `CREATE VIEW` fails if it exists; `CREATE OR REPLACE VIEW` makes the statement **idempotent** (safe to run on
  every deploy/start), `DROP VIEW IF EXISTS` is the other idiom.
- DDL statements commit implicitly in MySQL, so they can't be rolled back in a transaction.
- Under `ONLY_FULL_GROUP_BY`, the select list must be the grouping expression itself or aggregates:
  `DATE_FORMAT(created_at,'%Y-%m')` in both `SELECT` and `GROUP BY`.

**Date bucketing:** `DATE_FORMAT(ts,'%Y-%m')` yields `'2026-02'`. Fine for small data; on big tables a function
on the column prevents index use, so reports there filter on a plain date range or pre-aggregate.

## Challenge

Implement `createMonthlyRevenueView…()` so it creates/replaces a view named **`v_monthly_revenue`** with columns:

| column | meaning |
|---|---|
| `month` | `'YYYY-MM'` of `orders.created_at` |
| `orders` | number of orders |
| `gross_cents` | sum of `orders.total_cents` |

Only orders with status `'paid'` or `'shipped'` count. Calling it twice must not fail, and the view must reflect
new orders without being recreated.

The `read…` helpers in `challenge.ts` are provided (the raw form selects from the view; the Drizzle form declares
it with `mysqlView(...).existing()`). Only the `create…` functions are yours.

## Run
`npm run challenge:sql-queries -- 09-`
