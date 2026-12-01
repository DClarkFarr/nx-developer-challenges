# 07 · Category tree  ★★★ (recursive CTE)

**Page:** Categories → the full tree under "Apparel".

`categories.parent_id` forms a tree of unknown depth. Implement `categoryTree(rootId)` returning
`{ id, name, depth }` for the root (depth 0) and **all of its descendants**, sorted by `depth`, then `name`.
An unknown `rootId` returns `[]`.

Hint: `WITH RECURSIVE tree AS (anchor UNION ALL step) SELECT …`.
The Drizzle form has no recursive-CTE builder in this setup: use `db.execute(sql\`…\`)`
(it resolves to `[rows, fields]` with mysql2).

Run: `npm run challenge:sql-queries -- 07-`
