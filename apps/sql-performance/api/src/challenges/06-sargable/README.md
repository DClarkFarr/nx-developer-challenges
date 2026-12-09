# 06 · Sargable predicates  ★★

**Table:** `orders`. The index on `created_at` **already exists** (it's declared for you in `indexes`).

## The challenge

`ordersOnDay(day)` returns every order placed on one calendar day. There is an index on `orders.created_at`, yet the
query still scans the entire table:

```sql
WHERE DATE(created_at) = '2025-09-15'
```

Rewrite the predicate (**both forms**) so MySQL can use the index. Don't touch the index.

Passes when: the result is right and at most `3 × result size + 100` rows are read.

## Concepts

**Sargable** ("Search ARGument ABLE"): a predicate the engine can answer by seeking in an index. The rule: the
**indexed column must stand alone on one side** of the comparison.

**Why `DATE(created_at) = x` isn't.** The index is sorted by `created_at`, not by `DATE(created_at)`. MySQL cannot
know which index entries produce the date `2025-09-15` without computing `DATE()` for each one, so it scans.

**The rewrite.** Move the work to the other side, to the constant, so the column stays bare:

```sql
created_at >= '2025-09-15 00:00:00' AND created_at < '2025-09-16 00:00:00'
```

A half-open range `[start, next_start)` is also the correct way to express "a day" for `DATETIME`s: `BETWEEN … AND
'2025-09-15 23:59:59'` silently loses rows with fractional seconds.

**Other common non-sargable patterns:**

| Slow | Fast |
|---|---|
| `YEAR(created_at) = 2025` | `created_at >= '2025-01-01' AND created_at < '2026-01-01'` |
| `LOWER(email) = ?` | store/compare a normalised column, use a case-insensitive collation, or a functional index |
| `price_cents + 100 > ?` | `price_cents > ? - 100` |
| `name LIKE '%x'` | FULLTEXT / reversed column (challenge 04) |
| `col = ?` where `col` is VARCHAR and `?` is a number | pass the right type (implicit casts disable indexes) |

**Functional indexes (MySQL 8.0.13+).** `CREATE INDEX … ((DATE(created_at)))` makes the *original* predicate indexable. It is a
valid alternative, but rewriting the query is cheaper (no extra index to maintain) when you control the query.

**How to spot it.** `EXPLAIN` shows `access: ALL` (or a scan of the wrong index) even though a suitable index
exists in `possible_keys`.

## Hints

<details><summary>Hint 1</summary>Compute the next day in code and compare <code>created_at</code> against two bounds. <code>nextDay(day)</code> is provided in <code>perf.ts</code>.</details>
