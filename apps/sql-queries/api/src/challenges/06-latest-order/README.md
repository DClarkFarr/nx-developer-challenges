# 06 · Latest order per customer  ★★★

**Topic:** window functions, "greatest-n-per-group" · **Page:** Latest

## Concepts

**The problem:** "give me the newest row *for each* customer". `GROUP BY customer_id` + `MAX(created_at)` gets
you the date but not the rest of that row (the order id), and joining back on the max date breaks on ties.

**Window functions** compute a value across a set of related rows **without collapsing them** (unlike
`GROUP BY`, every input row survives):

```sql
ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC, id DESC)
```
- `PARTITION BY` = the "group" (restart numbering for each customer).
- `ORDER BY` inside `OVER` = ranking order. Add a unique tiebreaker (`id`) so the result is deterministic.
- Window functions are evaluated **after** `WHERE`/`GROUP BY`/`HAVING`, so you can't filter on them in the
  same `SELECT`. Wrap in a subquery or CTE and filter `rn = 1` outside.

| Function | Behaviour on ties |
|---|---|
| `ROW_NUMBER()` | 1,2,3,4 — always unique, arbitrary among ties unless you add a tiebreaker |
| `RANK()` | 1,1,3,4 — ties share a rank, gaps after |
| `DENSE_RANK()` | 1,1,2,3 — ties share a rank, no gaps |
| `LAG(x)` / `LEAD(x)` | value from the previous / next row in the window |
| `SUM(x) OVER (…)` | running totals and per-partition totals |

Alternatives you should recognise: a correlated subquery
(`WHERE created_at = (SELECT MAX(created_at) FROM orders WHERE customer_id = o.customer_id)`) or a self
anti-join. Both work; windows are usually clearer and faster on MySQL 8.

## Challenge

Return `{ customerId, orderId }`: the **most recent** order of each customer that has orders.
Most recent = greatest `created_at`; break ties with the greater `id`. Any status counts.
Sort by `customerId`. Customers with no orders aren't returned.

## Run
`npm run challenge:sql-queries -- 06-`
