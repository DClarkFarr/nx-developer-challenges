# 06 · Fix the deadlock  ★★★★

**Topic:** deadlocks, lock ordering · **Page:** Lab → Deadlock

> **Starts with a buggy implementation.** `transferStock` works until two transfers run in opposite directions.

## Concepts

**Deadlock** = transactions waiting on each other forever:

| time | T1: move A → B | T2: move B → A |
|---|---|---|
| 1 | locks row A | |
| 2 | | locks row B |
| 3 | wants row B… **waits for T2** | |
| 4 | | wants row A… **waits for T1** |

Neither can proceed. InnoDB **detects** the cycle immediately, picks a victim, **rolls it back** and fails it with
`ER_LOCK_DEADLOCK` (errno 1213, "Deadlock found when trying to get lock; try restarting transaction"). The survivor
continues. Deadlocks aren't a database bug; they're a consequence of your lock order.

**Preventing them (in order of preference)**
1. **Always acquire locks in the same global order**: e.g. sort the ids ascending and lock the smaller id first,
   regardless of which is the "from" side. With a consistent order, a cycle is impossible.
2. Lock everything you'll need **up front**, early in the transaction.
3. Keep transactions short and touch few rows.
4. Use lower-contention designs (atomic `UPDATE … SET x = x + ?` statements, finer-grained rows).
5. As a safety net, **retry** the whole transaction when you get 1213. (Never retry just the failing statement: the
   rollback undid the whole transaction.)

Debugging: `SHOW ENGINE INNODB STATUS` prints the "LATEST DETECTED DEADLOCK" section with both transactions' statements
and the locks they held and wanted.

## Challenge

`transferStock(fromId, toId, qty, hook?)` moves `qty` units of stock from one variant to another atomically
(transaction; subtract from `from`, add to `to`). Throw `InsufficientStockError(fromId)` if `from` has less than `qty`
(and change nothing). Concurrent transfers in **opposite directions** must all complete without deadlocking.

The buggy starter locks `from` first and `to` second. The spec runs transfers 1→2 and 2→1 at the same time and calls
`hook` right after the first lock to make the clash certain. Keep that `await hook?.()` right after you take your first lock.

## Run
`npm run challenge:sql-transactions -- 06-`
