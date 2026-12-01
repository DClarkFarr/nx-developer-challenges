# 01 · Paid order lines  ★☆☆ (inner joins)

**Page:** Orders → shows the result in a table.

Return one row per line item of every **paid** order (status exactly `'paid'`):
`{ orderId, email, sku, quantity }`, sorted by `orderId`, then `sku`.

You must join `orders → customers`, `orders → order_items`, `order_items → variants`.

Implement both forms in `challenge.ts`: `orderLinesRaw` (mysql2 `pool.query`) and `orderLinesDrizzle` (query builder).

Run: `npm run challenge:sql-queries -- 01-` · Check the reference: `npm run challenge:sql-queries:solutions -- 01-`
