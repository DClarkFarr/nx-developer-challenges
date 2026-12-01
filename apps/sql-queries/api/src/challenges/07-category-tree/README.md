# 07 · Category tree  ★★★

**Topic:** hierarchical data, recursive CTEs · **Page:** Categories

## Concepts

**Adjacency list.** A tree stored as `categories(id, parent_id)`. Simple to write, but "all descendants of X"
needs recursion because the depth is unknown, and plain joins can only follow a fixed number of hops.

**CTE (`WITH`)** names a subquery so you can read it like a table and reuse it:
`WITH recent AS (SELECT …) SELECT … FROM recent`. Readability tool; MySQL 8+.

**Recursive CTE** has two parts glued with `UNION ALL`:
```sql
WITH RECURSIVE tree AS (
  SELECT id, name, 0 AS depth FROM categories WHERE id = :root      -- 1. anchor: where to start
  UNION ALL
  SELECT c.id, c.name, t.depth + 1                                   -- 2. step: join children to
  FROM categories c JOIN tree t ON c.parent_id = t.id                --    what we found so far
)
SELECT * FROM tree;
```
MySQL runs the anchor, then repeatedly runs the step against only the *newly found* rows until no new rows appear.
- Carry a counter (`depth`) or a path string through the step to get levels / breadcrumbs.
- **Cycles** (A→B→A) would recurse forever; MySQL stops at `cte_max_recursion_depth` (default 1000) with an
  error. Guard with a depth limit or a visited-path check.
- Column types come from the **anchor**: if the anchor selects `''` as a path, longer values later get
  truncated/errored. Cast the anchor to a wide enough type (`CAST('' AS CHAR(255))`).

Other tree models (for context): materialized path (`/1/5/`), nested sets, closure table. Trade write
simplicity against read speed.

## Challenge

`categoryTree(rootId)` returns `{ id, name, depth }` for the root (depth 0) and **all descendants**, sorted by
`depth`, then `name`. Unknown `rootId` → `[]`.

The Drizzle form has no recursive-CTE builder here: use `db.execute(sql`…`)`; with mysql2 it resolves to
`[rows, fields]`.

## Run
`npm run challenge:sql-queries -- 07-`
