# 02 · Column order matters  ★★

**Table:** `orders`. About 4% of orders are `refunded`; 60% are `paid`.

## The challenge

`recentOrdersWithStatus(status, since, limit)` returns the newest `limit` orders with a given status since a date:

```sql
WHERE status = ? AND created_at >= ?
ORDER BY created_at DESC
LIMIT 25
```

Declare **one composite index** in `indexes` so that MySQL reads only about as many rows as it returns, and does
**no filesort**. Two column orders are both "an index on status and created_at", and only one of them is good.

Passes when: the result is right, at most **100 rows** are read, and the plan has **no filesort**.

## Concepts

**Composite (multi-column) index.** An index on `(a, b)` is sorted by `a`, then by `b` within each `a`. Think of a
phone book sorted by last name, then first name.

**Leftmost-prefix rule.** MySQL can use an index `(a, b, c)` for predicates on `a`, on `a,b`, or on `a,b,c`, but not
for `b` alone. A phone book is useless for finding everyone called "Ada".

**The equality → range → sort rule of thumb.** Put columns compared with `=` first, then the column used in a range
(`>=`, `<`, `BETWEEN`), and note that once a range column is used, the columns after it cannot narrow the search.
When the equality columns are all fixed, rows for that prefix are *already sorted* by the next column, so
`ORDER BY` is free and `LIMIT` can stop early.

**Filesort.** If rows come out of the index in the wrong order, MySQL collects all matches and sorts them
("Using filesort"). With `LIMIT 25` over a 4% status, that is a lot of wasted work. A good index makes the sort
disappear because index order *is* the sort order.

**Why the wrong order hurts.** With `(created_at, status)` MySQL walks the newest orders backwards and checks the
status of each. Only 1 in 25 is `refunded`, so to find 25 refunds it reads ~625 rows. With `(status, created_at)` it jumps
straight to the `refunded` section and reads the last 25 entries.

**Low-cardinality columns.** `status` has 5 values, so an index on `status` *alone* is weak. It becomes powerful as
the **leading column of a composite**, because the second column then provides sorting and range limits.

## Hints

<details><summary>Hint 1</summary>One equality column, one range/sort column. Which goes first?</details>
<details><summary>Hint 2</summary><code>CREATE INDEX idx_orders_status_created ON orders (status, created_at)</code></details>
