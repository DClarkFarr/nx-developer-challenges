# 08 · Two queries, two indexes  ★★★

**Table:** `logs` (1,000,000 rows). Every business event writes a row, so inserts must stay cheap.

## The challenge

Two queries hit the audit log:

* **A. Entity timeline**: the 20 newest log entries for one entity.
  `WHERE entity_type = ? AND entity_id = ? ORDER BY created_at DESC LIMIT 20`
* **B. Daily activity**: how many logs of each `action` for one entity type on one day.
  `WHERE entity_type = ? AND created_at >= ? AND created_at < ? GROUP BY action`

Declare **at most 2 indexes** that make both fast. Without any index each query scans a million rows.
Extra indexes are not free: the log table is written constantly.

Passes when:

* `indexes` has **≤ 2** entries;
* A returns the right rows, reads **≤ 100 rows** and needs **no filesort**;
* B returns the right counts and reads at most `2 × (rows that match) + 200`.

## Concepts

**Design indexes for a *set* of queries, not one at a time.** Start from each query's predicates, sort and group
requirements, then look for overlaps. One index rarely serves two different access patterns, but one index often serves
the *same* pattern at several levels of detail (via its leftmost prefix).

**Equality columns, then the sort column.** For A, `entity_type` and `entity_id` are `=` comparisons, so they
lead; `created_at` comes next so rows for that entity are already in time order, and `ORDER BY … DESC LIMIT 20`
reads the last 20 index entries. MySQL can scan a B-tree backwards, so you do not need a `DESC` index (though 8.0+ supports them).

**The leftmost prefix can be too short.** The index for A, `(entity_type, entity_id, created_at)`, can be used for B's
`entity_type = ?` but then has to look at every `entity_id` under it to check the date: not selective. B wants
`(entity_type, created_at)`.

**Redundant indexes.** `(entity_type)` alone is useless once `(entity_type, …)` exists; the composite already serves
every query the shorter one could. Dropping redundant indexes is one of the safest write-performance wins.

**What an index costs on writes.** Every `INSERT` adds one entry to *each* index (random page writes, undo/redo
log, buffer pool pressure). On a hot, append-mostly log table, 6 indexes can make inserts several times slower than 2.
Measure with `EXPLAIN` and slow-query data, and prune.

**Low-cardinality leading columns are fine here.** `entity_type` has only 3 values, normally a poor lone index, but as
the first column of a composite it *partitions* the index into three sorted regions, and the next column does the
real work.

**Beyond indexes.** If B is run constantly, challenge 07's summary table is the next step.

## Hints

<details><summary>Hint 1</summary>One index per query. Which columns are compared with <code>=</code> in each?</details>
<details><summary>Hint 2</summary>
A: <code>(entity_type, entity_id, created_at)</code> · B: <code>(entity_type, created_at)</code>
</details>
