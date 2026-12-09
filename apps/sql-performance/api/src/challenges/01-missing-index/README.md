# 01 · The missing index  ★

**Table:** `orders` (400,000 rows in the dev database, one year of orders in `created_at` order).

## The challenge

`ordersPlacedBetween(from, to)` returns the orders placed in a time window. It is **correct but slow**: MySQL
reads every order to find the few hundred that match. Make it fast **without changing the query**, by declaring the
right index in the `indexes` array of `challenge.ts`.

The check passes when the query returns the right rows **and** reads at most `3 × result size + 100` rows.

```
npm run challenge:sql-performance -- 01-
```

or open the **Missing index** lab in the web app (http://localhost:4230) and press *Run*.

## How the harness works (same for every challenge in this app)

* `indexes` is **declarative**. Each run drops every index named `idx_*` / `ft_*` and creates exactly the ones you
  list, so the database always matches your file. Built-in indexes (primary keys, foreign keys, unique keys) are never touched.
* **Names must start with `idx_`** (`ft_` for FULLTEXT).
* "Rows read" is the sum of the session's `Handler_read_*` counters: how many rows the storage engine handed to
  MySQL. It is deterministic, unlike wall-clock time, so the checks never flake. The web app also shows milliseconds.
* The big tables are **persistent**: they are generated once and survive restarts.

## Concepts

**Full table scan.** With no usable index, `WHERE created_at >= ? AND created_at < ?` forces InnoDB to read the
whole clustered index (the table itself, ordered by primary key) and test every row. Cost grows with table size, not
with the size of the answer.

**B-tree index.** A secondary index is a sorted copy of some columns plus the primary key. MySQL can binary-search
to the start of a range and read just the entries in it. Cost grows with the *answer*, plus a few page reads.

**Clustered index.** InnoDB stores the table as a B-tree on the primary key. A secondary-index hit therefore needs
one extra lookup in the clustered index to get the other columns (a "bookmark lookup"). That is cheap for hundreds
of rows and expensive for millions, which is why very unselective indexes are ignored.

**Selectivity.** An index helps in proportion to how few rows the predicate keeps. A six-hour window out of a year
keeps about 0.07% of the rows, which is excellent. An index on a column with 3 distinct values rarely helps alone.

**`EXPLAIN`.** `EXPLAIN SELECT …` shows the access type (`ALL` = full scan, `range` / `ref` = index) and the chosen
`key`. The lab page prints this for every query you run.

**Writes pay for indexes.** Every index must be updated on every `INSERT`/`UPDATE`, and takes disk and buffer-pool
space. Add indexes for queries you actually run (challenge 08 makes you spend them carefully).

## Hints

<details><summary>Hint 1</summary>Which column is in the <code>WHERE</code> clause and also in the <code>ORDER BY</code>?</details>
<details><summary>Hint 2</summary>
`CREATE INDEX idx_orders_created_at ON orders (created_at)`. Run <code>EXPLAIN</code> in the lab to see
<code>access: range</code> instead of <code>ALL</code>.
</details>
