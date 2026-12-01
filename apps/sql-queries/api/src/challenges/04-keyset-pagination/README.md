# 04 · Keyset pagination  ★★☆

**Page:** Catalog → product-variant grid with a "Load more" button.

Implement `listVariantsPage({ limit, cursor })` returning `{ items, nextCursor }`.

- `items`: up to `limit` variants as `{ id, sku, priceCents }`, ordered by `id` ascending,
  starting strictly **after** `cursor` (`null` = from the beginning).
- `nextCursor`: the last item's `id` if more rows exist, otherwise `null`.
- Do NOT use `OFFSET`. Do NOT run a separate `COUNT(*)`. (Hint: fetch `limit + 1` rows.)
- The last page must have `nextCursor === null`, even when the total is an exact multiple of `limit`.

The spec deletes a row between two page fetches to prove you're really using a keyset.

Run: `npm run challenge:sql-queries -- 04-`
