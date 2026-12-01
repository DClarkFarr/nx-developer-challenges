# 08 · Top 2 sellers per category  ★★★

**Topic:** top-N per group, aggregate + window together, subquery filtering · **Page:** Best sellers

## Concepts

**Top-N per group** = rank rows inside each group, keep rank ≤ N. It's the generalisation of challenge 06
(N = 1). `LIMIT 2` can't do it: it limits the whole result, not each group.

**Order of evaluation** (explains most "why can't I use that here?" errors):
`FROM/JOIN → WHERE → GROUP BY → HAVING → window functions → SELECT aliases → ORDER BY → LIMIT`
- You can't reference a select alias in `WHERE`/`HAVING`, or a window function result in the same query's
  `WHERE`. Wrap it: `SELECT … FROM (SELECT …, ROW_NUMBER() OVER (…) AS place …) t WHERE place <= 2`.
- Because windows run *after* `GROUP BY`, a window may order by an aggregate:
  `ROW_NUMBER() OVER (PARTITION BY category ORDER BY SUM(qty) DESC)`.

**Tie-breaking decides correctness.** "Top 2 with a tie for 2nd" is ambiguous unless you specify the tiebreaker
(`sku ASC` here). Choose `ROW_NUMBER` for exactly N rows per group, `RANK`/`DENSE_RANK` if ties should all be kept.

**Filter where it belongs:** excluding cancelled orders is a *row* filter, so it goes in `WHERE` (or in the
`JOIN … ON` of the inner join), **before** aggregation. Filtering after the sum would be a different, wrong number.

**Grouping keys:** group by the variant's primary key (and its selected columns) plus the category, so two
variants that happen to share a sku-like label are never merged.

## Challenge

For each **category** (the product's own `category_id`) return its **top 2 variants by units sold**:
`{ categoryId, sku, unitsSold, place }` with `place` 1 or 2.
- Units = `SUM(order_items.quantity)`; **ignore `'cancelled'` orders** (refunded still counts).
- Ties broken by `sku` ascending (string order).
- Variants that never sold, and categories with no sales, don't appear.
- Sort by `categoryId`, then `place`.

## Run
`npm run challenge:sql-queries -- 08-`
