# 01 · Paid order lines  ★☆☆

**Topic:** inner joins · **Page:** Orders

## Concepts

**Why joins?** Relational data is split across tables (normalization). A *join* stitches rows from two
tables back together by comparing columns, usually a foreign key to a primary key
(`orders.customer_id = customers.id`).

| Join | Keeps | Use when |
|---|---|---|
| `INNER JOIN` (or just `JOIN`) | only rows with a match on **both** sides | you only care about related rows that exist |
| `LEFT JOIN` | **all** rows from the left table; right columns are `NULL` when there is no match | "include the left row even if it has nothing related" (see challenge 02/03) |
| `RIGHT JOIN` | mirror of LEFT; rarely used, just swap table order and use LEFT | — |
| `FULL OUTER JOIN` | all rows from both sides | **MySQL has no `FULL OUTER JOIN`**; emulate with `LEFT JOIN … UNION … RIGHT JOIN` |
| `CROSS JOIN` | every combination (cartesian product) | generating combinations; usually an accident when you forget `ON` |

Things to know:
- `ON` says how rows match; `WHERE` filters the result afterwards. For INNER joins they're interchangeable,
  for LEFT joins they are **not** (challenge 02/03).
- **Row multiplication:** joining a parent to a child returns one row *per child*. An order with 3 items
  appears 3 times. That's exactly what this challenge wants; later challenges show when it bites.
- Alias tables (`orders o`) and alias columns (`o.id AS orderId`) so the result has the property names you want.
- `ORDER BY` is the only thing that guarantees order. Without it MySQL may return rows in any order.
- Drizzle: `db.select({...}).from(a).innerJoin(b, eq(b.aId, a.id))`; the select object is your output shape.

## Challenge

Return one row per line item of every **paid** order (status exactly `'paid'`):
`{ orderId, email, sku, quantity }`, sorted by `orderId`, then `sku`.

Join `orders → customers`, `orders → order_items`, `order_items → variants`.
Implement both forms in `challenge.ts`: `orderLinesRaw` (mysql2 `pool.query`) and `orderLinesDrizzle`.

## Run
`npm run challenge:sql-queries -- 01-` · reference check: `SOLUTIONS=1 npm run challenge:sql-queries -- 01-`
