# 09 · Monthly revenue view  ★★☆ (views)

**Page:** Revenue → monthly report read from a database view.

Implement `createMonthlyRevenueView…()` so it creates (or replaces) a MySQL **view** named `v_monthly_revenue`
with exactly these columns:

| column | meaning |
|---|---|
| `month` | `'YYYY-MM'` of `orders.created_at` |
| `orders` | number of orders |
| `gross_cents` | sum of `orders.total_cents` |

Only orders with status `'paid'` or `'shipped'` count. It must be **idempotent** (calling it twice must not fail)
and must reflect new orders without being recreated (that's the point of a view).

The `read…` helpers in `challenge.ts` are already written: the raw form selects from the view with SQL, the
Drizzle form declares it with `mysqlView(...).existing()`. Only the `create…` functions are yours.

Run: `npm run challenge:sql-queries -- 09-`
