# 07 · Pre-aggregate with a summary table  ★★★

**Tables:** `order_items` (1,000,000 rows) → `daily_variant_stats` (empty, yours to fill).

## The challenge

A dashboard asks, many times a minute, *"how much of variant 7 did we sell between June 1 and June 30?"*.
Answering from the raw data means joining a variant's thousands of order lines to their orders and summing them,
every single time. Build a **summary table** instead:

1. `rebuildDailyStats()` fills `daily_variant_stats` (one row per **day × variant**: `units_sold`, `revenue_cents`)
   from `orders` + `order_items`, counting only orders whose status is `paid` or `shipped`. It must be **safe to run
   twice** (no duplicate-key error, no doubled numbers).
2. `variantRevenue(variantId, fromDay, toDay)` answers from the summary table: `{ unitsSold, revenueCents }` for the
   inclusive day range.
3. Declare an index in `indexes` that makes the lookup read only a few dozen rows. The table already has a unique key,
   but is it in the right order for *this* query?

Both functions start as `todo(...)`: implement the raw and the Drizzle forms.

Passes when: the totals equal the aggregate computed from the raw tables, the rebuild can run twice, and the lookup
reads **≤ 100 rows**.

## Concepts

**Summary (rollup) tables.** Precompute an aggregate at a coarser grain (per day per variant instead of per order
line) so reads touch hundreds of rows, not hundreds of thousands. The classic trade: **cheap reads, work moved to write
time or to a refresh job**, plus the risk of the summary drifting from the truth.

**Ways to keep it fresh:** a full periodic rebuild (this challenge), incremental upsert on each order
(`INSERT … ON DUPLICATE KEY UPDATE units_sold = units_sold + ?`, see sql-transactions 04), or a scheduled job that only
recomputes recent days. Pick by how stale the dashboard may be.

**Idempotent rebuilds.** A job that may be retried must produce the same result when run twice. Either clear first
(`DELETE`/`TRUNCATE`) or upsert with *assignment* (`= VALUES(...)`), never `+=`.

**Set-based beats row-by-row.** One `INSERT … SELECT … GROUP BY` runs inside the database at engine speed. Looping over 1M
rows in Node would take minutes and a million round trips (see challenge 05).

**Index column order, again.** A unique key on `(day, variant_id)` serves "all variants on a day". The dashboard query
is `variant_id = ? AND day BETWEEN …`: equality first, range second, so it needs `(variant_id, day)`. The same
two columns in the other order are a different index.

**Materialised views.** MySQL has no native ones; a summary table that you refresh is the standard stand-in
(PostgreSQL's `MATERIALIZED VIEW` is the same idea built in).

**Caching is a cousin.** A Redis/in-process cache of query results has the same freshness problem. A summary table is a
*durable* cache that can be queried and joined like any other table.

## Hints

<details><summary>Hint 1</summary>
<code>INSERT INTO daily_variant_stats (day, variant_id, units_sold, revenue_cents) SELECT DATE(o.created_at), oi.variant_id,
SUM(oi.quantity), SUM(oi.quantity * oi.unit_price_cents) … GROUP BY DATE(o.created_at), oi.variant_id</code>
</details>
<details><summary>Hint 2</summary>Run <code>DELETE FROM daily_variant_stats</code> first, or the second run violates <code>uq_day_variant</code>.</details>
<details><summary>Hint 3</summary>The rebuild reads 1M rows; in the dev database expect it to take a while, which is exactly why you would not run it per request.</details>
