# 02 · Products never ordered  ★★☆

**Topic:** LEFT JOIN, anti-joins, `EXISTS` · **Page:** Unsold

## Concepts

**LEFT JOIN keeps the left row even without a match.** Columns from the right table come back `NULL`.
That makes `LEFT JOIN … WHERE right.id IS NULL` the classic **anti-join**: "rows in A with nothing in B".

```sql
SELECT p.* FROM products p
LEFT JOIN variants v ON v.product_id = p.id
WHERE v.id IS NULL;            -- products with no variants
```

Three ways to write "A rows that have no related B rows":

| Form | Notes |
|---|---|
| `LEFT JOIN … WHERE b.id IS NULL` | fine for a **single** hop; breaks when the relationship is a chain with partial matches (this challenge) |
| `NOT EXISTS (SELECT 1 FROM b WHERE b.a_id = a.id)` | clearest intent, handles NULLs and multi-hop subqueries correctly, short-circuits |
| `NOT IN (SELECT a_id FROM b)` | **dangerous:** if the subquery returns any `NULL`, the whole `NOT IN` yields no rows |

`EXISTS` only asks "is there at least one row?", so it never multiplies rows and the select list
(`SELECT 1`) is irrelevant. It can contain joins of its own.

**The WHERE-vs-ON trap:** putting a condition on the right table in `WHERE` (`WHERE oi.qty > 1`) silently turns
a LEFT JOIN into an INNER JOIN, because `NULL > 1` isn't true. Conditions that should only restrict *matching*
belong in `ON`.

## Challenge

Return `{ id, name }` for every product that has **never appeared in any order**, sorted by `id`.
"Ordered" = any variant of the product appears in `order_items`, whatever the order status.

Traps (read after your first failed attempt):
- A product with **no variants at all** must still be returned.
- A product where **only some variants** sold must NOT be returned. A naive
  `products LEFT JOIN variants LEFT JOIN order_items WHERE order_items.id IS NULL` returns it via its unsold variant.

## Run
`npm run challenge:sql-queries -- 02-`
