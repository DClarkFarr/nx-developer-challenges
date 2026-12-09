# 08 · A consistent report under concurrent writes  ★★★★

**Topic:** isolation levels, MVCC snapshots, non-repeatable reads · **Page:** Lab → Snapshot

> **Starts with a buggy implementation.** The two numbers it returns can disagree with each other.

## Concepts

**Isolation** (the "I" in ACID) = how much one transaction can see of others' concurrent work. SQL defines four levels:

| Level | Dirty read | Non-repeatable read | Phantom read |
|---|---|---|---|
| `READ UNCOMMITTED` | possible | possible | possible |
| `READ COMMITTED` | no | **possible** | possible |
| `REPEATABLE READ` (**InnoDB default**) | no | no | mostly no* |
| `SERIALIZABLE` | no | no | no (readers block writers) |

- **Dirty read:** seeing another transaction's *uncommitted* data.
- **Non-repeatable read:** reading the same row twice in a transaction and getting different values because someone
  committed in between.
- **Phantom read:** re-running a query and getting *new rows* that someone inserted and committed in between.
- *InnoDB's REPEATABLE READ avoids phantoms for plain `SELECT`s via snapshots, but not for locking reads/writes.

**MVCC snapshots.** InnoDB keeps old row versions. In `REPEATABLE READ`, the **first plain `SELECT`** in a transaction fixes a
**snapshot**; every later plain `SELECT` in that transaction sees the database as of that moment, no locks needed. In
`READ COMMITTED` each statement gets a fresh snapshot.

**Consistent vs locking reads.** Plain `SELECT` = consistent read (snapshot). `SELECT … FOR UPDATE`, `UPDATE` and `DELETE`
always see the **latest committed** data, even in `REPEATABLE READ`. Mixing the two in a transaction can surprise you.

**The bug here.** A "revenue report" runs two queries: the order **count** and the revenue **sum**. Each runs in autocommit mode,
as its own statement. If an order is committed between them, the count excludes it and the sum includes it, so
`sum / count` is nonsense. Putting both queries in **one transaction** (`REPEATABLE READ`, the default) gives both the same
snapshot. (`START TRANSACTION WITH CONSISTENT SNAPSHOT` starts the snapshot immediately.)

Other things to know: `SET TRANSACTION ISOLATION LEVEL …` (applies to the next transaction); write skew (two transactions read
overlapping data, write different rows, and together break a rule, which only `SERIALIZABLE` or explicit locks prevent); Postgres'
default is `READ COMMITTED`, so code ported between engines can behave differently.

## Challenge

`paidRevenueReport(hook?)` returns `{ orderCount, totalCents }` for orders with `status = 'paid'`: the number of orders
and the sum of `total_cents`. Both values must describe the **same moment in time**, even if an order is committed while the
report runs. Take the count first, call `await hook?.()`, then take the sum (the spec uses the hook to insert a new paid order
at exactly that point and expects the report to ignore it).

## Run
`npm run challenge:sql-transactions -- 08-`
