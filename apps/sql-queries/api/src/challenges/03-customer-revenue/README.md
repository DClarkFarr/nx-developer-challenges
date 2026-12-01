# 03 · Net revenue per customer  ★★☆

**Topic:** `GROUP BY`, aggregates, `COALESCE`, join fan-out · **Page:** Customers

## Concepts

**Aggregates** collapse many rows into one per group: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`.
`GROUP BY c.id` makes one output row per customer; every selected column must be either grouped or
aggregated (`ONLY_FULL_GROUP_BY`, on by default). Grouping by the primary key lets you select that
table's other columns because they're functionally dependent on it.

- `COUNT(*)` counts rows; `COUNT(col)` counts non-`NULL` values; `SUM` over zero rows is `NULL`, not 0.
- **`COALESCE(x, 0)`** returns the first non-NULL argument. Use it to turn "no rows" into 0.
- **Conditional aggregation:** `SUM(CASE WHEN type='charge' THEN amount ELSE -amount END)` computes several
  metrics in one pass instead of several queries.
- `SUM` of an integer column is `DECIMAL` in MySQL. The driver may hand you a string; `CAST(... AS SIGNED)`
  (or Drizzle's `.mapWith(Number)`) gives a JS number.
- `WHERE` filters rows **before** grouping; `HAVING` filters groups **after**.

**Join fan-out (the classic bug):** if you join `orders` to both `transactions` *and* `order_items`,
an order with 2 transactions and 3 items yields 6 rows, and your `SUM(amount)` is triple-counted.
Rule: aggregate only along **one** one-to-many path per query, or pre-aggregate each branch in a subquery.

**LEFT JOIN + condition:** `LEFT JOIN transactions t ON t.order_id = o.id AND t.status = 'succeeded'`
keeps customers whose transactions all failed. Moving the status test to `WHERE` would drop them.

## Challenge

Return `{ email, netCents }` for **every** customer (including those with no orders), where `netCents` =
sum of **succeeded** `charge` transactions minus sum of **succeeded** `refund` transactions across all of that
customer's orders. Sort by `netCents` desc, then `email` asc. Failed transactions count for nothing.

## Run
`npm run challenge:sql-queries -- 03-`
