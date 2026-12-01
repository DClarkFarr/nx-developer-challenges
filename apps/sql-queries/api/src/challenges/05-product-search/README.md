# 05 · Product search with dynamic filters  ★★☆

**Page:** Search → filter form + product cards.

Implement `searchProducts(filters)` returning `{ id, name, status }[]` sorted by `id`.
All filters are optional and combine with AND:

| filter | meaning |
|---|---|
| `q` | name contains `q`, case-insensitive |
| `categoryId` | product is in exactly this category |
| `status` | `'active' \| 'draft' \| 'archived'` |
| `minPriceCents` / `maxPriceCents` | product has **at least one** variant priced within the bound(s) |

Rules:
- Build the WHERE clause dynamically. **Never** string-concatenate user input (the spec tries `'; DROP TABLE products; --`).
- A product with several matching variants must appear **once** (no duplicates from joins; think `EXISTS`).
- With no filters, return everything (including products that have no variants).

Run: `npm run challenge:sql-queries -- 05-`
