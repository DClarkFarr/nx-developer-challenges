# 06 · Latest order per customer  ★★★ (window functions)

**Page:** Latest orders.

Return `{ customerId, orderId }` — the **most recent** order of each customer that has orders.
"Most recent" = greatest `created_at`; break ties with the greater `id`. Any status counts.
Sort by `customerId`. Customers without orders are not returned.

Hint: `ROW_NUMBER() OVER (PARTITION BY … ORDER BY …)` in a subquery/CTE, then filter `= 1`.
(There are other ways — a correlated subquery or a self anti-join — but practise the window version.)

Run: `npm run challenge:sql-queries -- 06-`
