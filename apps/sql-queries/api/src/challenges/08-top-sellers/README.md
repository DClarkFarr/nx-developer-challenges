# 08 · Top 2 sellers per category  ★★★ (top-N per group)

**Page:** Best sellers.

For each **category** (the product's own `category_id`) return its **top 2 variants by units sold**:
`{ categoryId, sku, unitsSold, place }` where `place` is 1 or 2.

Rules:
- Units = `SUM(order_items.quantity)`; **ignore orders with status `'cancelled'`** (refunded still counts).
- Break ties by `sku` ascending (string order).
- Variants that never sold don't appear; categories with no sales don't appear.
- Sort by `categoryId`, then `place`.

Hint: aggregate, then `ROW_NUMBER() OVER (PARTITION BY category ORDER BY units DESC, sku)` and keep `<= 2`.
A window function may be ordered by an aggregate in the same SELECT (it's evaluated after GROUP BY).

Run: `npm run challenge:sql-queries -- 08-`
