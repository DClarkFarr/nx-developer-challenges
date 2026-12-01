# 05 · Product search with dynamic filters  ★★☆

**Topic:** dynamic `WHERE`, parameterized queries (SQL injection), `LIKE`, `EXISTS` · **Page:** Search

## Concepts

**SQL injection.** If you build SQL by concatenating user input (`"... LIKE '%" + q + "%'"`), input such as
`'; DROP TABLE products; --` becomes *code*. The fix is **parameterized queries**: send the SQL text with `?`
placeholders and the values separately; the driver/server never parses values as SQL.
- Placeholders can only stand in for **values**, not identifiers (table/column names) or keywords. If a
  user can choose a sort column, validate it against an allow-list instead.
- Drizzle's `eq`, `like`, `gte`… and the `sql` template tag parameterize automatically. `sql.raw()` does not.

**Dynamic filters.** Collect conditions in an array, push parameters in the same order, then
`WHERE a AND b AND c` (omit `WHERE` entirely when the array is empty). In Drizzle, `and(...conds)` ignores
`undefined` entries and returns `undefined` for none, so `.where(and(...conds))` just works.

**`LIKE`:** `%` matches any run of characters, `_` one character. `LIKE '%tee%'` can't use a normal B-tree
index (leading wildcard), so it scans. Case sensitivity follows the column collation (`*_ci` = case-insensitive,
the MySQL default). Search at scale needs `FULLTEXT` (see the future sql-performance app).

**Filtering on a one-to-many child without duplicating parents.** "Products having a variant priced between X
and Y" via `JOIN variants` returns a product once *per matching variant* (needs `DISTINCT`/`GROUP BY`).
`EXISTS (SELECT 1 FROM variants v WHERE v.product_id = p.id AND …)` returns each product at most once and says
exactly what you mean. Note the semantics: "at least one variant in range", not "all variants in range".

## Challenge

`searchProducts(filters)` returns `{ id, name, status }[]` sorted by `id`. All filters optional, combined with AND:

| filter | meaning |
|---|---|
| `q` | name contains `q`, case-insensitive |
| `categoryId` | product is in exactly this category |
| `status` | `'active' \| 'draft' \| 'archived'` |
| `minPriceCents` / `maxPriceCents` | product has **at least one** variant priced within the bound(s) |

No filters → everything, including products with no variants. Never concatenate user input into SQL.

## Run
`npm run challenge:sql-queries -- 05-`
