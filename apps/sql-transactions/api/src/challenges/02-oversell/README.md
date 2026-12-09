# 02 · Fix the oversell bug  ★★★★

**Topic:** race conditions, row locking (`SELECT … FOR UPDATE`) · **Page:** Lab → Oversell

> **This one starts with a working-looking but buggy implementation.** Your job is to find and fix the bug.

## Concepts

**Check-then-act race.** `reserveUnit` does "read the stock, if ≥ 1 then decrement". Each step is fine alone. But with
two shoppers at once:

| time | shopper A | shopper B |
|---|---|---|
| 1 | reads stock = 1 | |
| 2 | | reads stock = 1 |
| 3 | stock − 1 → 0 ✅ | |
| 4 | | stock − 1 → **−1** ✅ (oversold) |

Each transaction acted on a value that was already stale. Making the code transactional is **not** enough by itself.
Under the default isolation level a plain `SELECT` doesn't block anyone.

**Row locks.**
- `SELECT … FOR UPDATE` takes an **exclusive lock** on the rows it reads. Other transactions trying to
  lock or modify those rows **wait** until you `COMMIT`/`ROLLBACK`. It also reads the *latest committed* data
  (not an old snapshot), which is exactly what you need before changing it.
- `SELECT … FOR SHARE` takes a **shared lock**: others can read-lock it too, but nobody can modify it.
- InnoDB locks **index records**. Lock by primary key or an indexed column. A `WHERE` on an unindexed column can lock
  many rows (or the whole table).
- A waiting transaction gives up after `innodb_lock_wait_timeout` (default 50 s) with an error.

**Two valid fixes** (know both):
1. **Pessimistic:** `BEGIN; SELECT stock … FOR UPDATE; check; UPDATE …; COMMIT;`
2. **Atomic conditional update (often best):** one statement that checks and changes together:
   `UPDATE variants SET stock = stock - 1 WHERE id = ? AND stock >= 1` and look at `affectedRows`
   (1 = got it, 0 = sold out). The check and the write can't be separated, so there's no race and no explicit lock.

Trade-off: a hot row serialises everyone who wants it. That's correct here (stock is a single counter), but keep the
lock window short.

## Challenge

`reserveUnit(variantId, hook?)` returns `true` if one unit was reserved (stock decremented by 1) and `false` if sold
out or the variant doesn't exist. Stock must **never** go negative, even with many concurrent callers.

The spec fires 8 concurrent buyers at a variant with stock 2 and expects exactly 2 `true`s and a final stock of 0.
Keep the `await hook?.()` call between your "check" and your "write": the spec uses it to widen the race window so the bug
shows up every time. (If you use the atomic UPDATE there's no window left, which is the point.)

## Run
`npm run challenge:sql-transactions -- 02-`
