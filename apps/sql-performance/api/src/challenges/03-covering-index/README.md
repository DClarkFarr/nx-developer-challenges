# 03 · Covering index  ★★

**Table:** `orders`.

## The challenge

`topSpendersSince(since, limit)` finds the customers who spent the most in a period:

```sql
SELECT customer_id, COUNT(*), SUM(total_cents)
  FROM orders WHERE created_at >= ?
 GROUP BY customer_id ORDER BY SUM(total_cents) DESC, customer_id LIMIT 10
```

A plain index on `created_at` finds the rows quickly, but MySQL must then visit the table for **every** matching
order to read `customer_id` and `total_cents`. Declare an index that lets MySQL answer the query from the index
alone: a **covering index**.

Passes when: the result is right and `EXPLAIN` shows **`Using index`** (covering) for `orders`.

## Concepts

**Covering index.** If every column a query touches (in `SELECT`, `WHERE`, `GROUP BY`, `ORDER BY`) lives in the
index, InnoDB never reads the table rows. `EXPLAIN` shows `Using index` in the *Extra* column. (Do not confuse it
with `Using index condition`, which is index condition pushdown, a different thing.)

**Why it is fast.** A secondary index entry is small: just the indexed columns plus the primary key. Reading 30,000
narrow entries sequentially is far cheaper than 30,000 random lookups into the clustered index, each possibly a
different page.

**Every secondary index already contains the primary key.** `(created_at)` is really `(created_at, id)`.
That is why `SELECT id … WHERE created_at …` is covered for free.

**Column order inside a covering index.** Filter/range columns first (`created_at`), then the remaining columns the
query reads (`customer_id`, `total_cents`). Their order after the range column only affects what is *covered*, not
how the range is searched.

**The cost.** Wide indexes use more disk and memory and slow down writes. Only cover hot queries, and only with
the columns they really read. `SELECT *` can never be covered by a small index.

**Index-only vs. grouping.** The `GROUP BY` here still builds a temporary table, and that is fine: the point is that the
rows feeding it came straight from the index.

## Hints

<details><summary>Hint 1</summary>List every column of <code>orders</code> the query mentions.</details>
<details><summary>Hint 2</summary><code>CREATE INDEX idx_orders_covering ON orders (created_at, customer_id, total_cents)</code></details>
