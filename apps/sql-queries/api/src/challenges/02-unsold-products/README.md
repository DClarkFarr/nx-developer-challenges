# 02 · Products never ordered  ★★☆ (LEFT JOIN / anti-join)

**Page:** Unsold → products nobody has bought.

Return `{ id, name }` for every product that has **never appeared in any order**, sorted by `id`.
"Ordered" means any variant of the product appears in `order_items`, whatever the order status.

Traps (read after your first attempt fails):
- A product with **no variants at all** must still be returned.
- A product where **only some variants** sold must NOT be returned. A naive
  `LEFT JOIN … WHERE order_items.id IS NULL` returns it via its unsold variant.

Run: `npm run challenge:sql-queries -- 02-`
