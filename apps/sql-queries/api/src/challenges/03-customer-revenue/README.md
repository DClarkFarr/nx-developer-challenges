# 03 · Net revenue per customer  ★★☆ (aggregates, fan-out)

**Page:** Customers → revenue leaderboard.

Return `{ email, netCents }` for **every** customer (including those with no orders), where
`netCents` = sum of **succeeded** `charge` transactions minus sum of **succeeded** `refund` transactions
across all of that customer's orders. Sort by `netCents` desc, then `email` asc.

Hints:
- Failed transactions count for nothing.
- Customers with no orders/transactions must appear with `0` (LEFT JOINs + COALESCE).
- `SUM` yields DECIMAL; cast so you get a JS number.
- Do NOT also join `order_items` — it multiplies rows (fan-out) and inflates the sums.

Run: `npm run challenge:sql-queries -- 03-`
