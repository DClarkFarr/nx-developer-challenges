# 04 · Keyset pagination  ★★☆

**Topic:** pagination strategies, `ORDER BY` determinism, index-friendly queries · **Page:** Catalog

## Concepts

**Offset pagination:** `ORDER BY id LIMIT 20 OFFSET 40`.
- Simple, supports "jump to page 7".
- MySQL still reads and discards the first 40 rows, so cost grows with depth (page 50,000 is slow).
- **Unstable:** if a row is inserted/deleted while the user pages, rows are skipped or repeated.

**Keyset (a.k.a. cursor / seek) pagination:** remember the last key you returned and ask for what comes after it:
`WHERE id > :cursor ORDER BY id LIMIT 20`.
- With an index on the sort key, MySQL seeks straight to the position: cost is constant at any depth.
- Stable under concurrent inserts/deletes.
- Trade-off: no random page jumps; the sort key must be **unique and deterministic**. Sorting by a non-unique
  column (e.g. `created_at`) needs a tiebreaker: `WHERE (created_at, id) > (:ts, :id) ORDER BY created_at, id`.

**Knowing if there's a next page without `COUNT(*)`:** `COUNT(*)` over a big table is expensive. Fetch
`limit + 1` rows; if you got the extra one, there's more; return only `limit` and set the cursor to the last returned id.

**Always** pair `LIMIT` with `ORDER BY`; without it which rows you get is unspecified.
`pool.query` with `?` placeholders works for `LIMIT ?`; `pool.execute` (true prepared statements) is picky about it.

## Challenge

Implement `listVariantsPage({ limit, cursor })` returning `{ items, nextCursor }`.
- `items`: up to `limit` variants as `{ id, sku, priceCents }`, ordered by `id` asc, strictly **after** `cursor`
  (`null` = from the start).
- `nextCursor`: the last item's `id` if more rows exist, otherwise `null`. It must be `null` on the final page
  even when the total is an exact multiple of `limit`.
- No `OFFSET`, no separate `COUNT(*)`.

The spec deletes a row between two page fetches to prove you're using a keyset.

## Run
`npm run challenge:sql-queries -- 04-`
