# 03 · Optimistic update with a version column  ★★★

**Topic:** optimistic concurrency control, compare-and-swap · **Page:** Lab → Optimistic update

## Concepts

**The lost update.** Two admins open the same product. A sets the price to $17, B sets it to $19. Whoever saves last
silently overwrites the other, and neither knows.

**Pessimistic vs optimistic locking**
| | Pessimistic (challenge 02) | Optimistic (this one) |
|---|---|---|
| Idea | lock the row while you work | don't lock; **detect** a conflict at write time |
| Mechanism | `SELECT … FOR UPDATE` | a `version` column checked in the `WHERE` |
| Good when | conflicts are common, work is short | conflicts are rare, work is long (a human editing a form) |
| Cost | waiting, lock timeouts, deadlocks | a failed write you must retry or report |

**How it works.** The row carries `version` (starts at 0). A client reads the row *and its version*. To save, it sends
the version it saw:

```sql
UPDATE variants
   SET price_cents = ?, version = version + 1
 WHERE id = ? AND version = ?;      -- compare-and-swap
```
- `affectedRows = 1` → nobody changed it in the meantime; you won, and the version is now `expected + 1`.
- `affectedRows = 0` → someone else changed it first (or the row is gone). **Do not overwrite.** Reload and let
  the user retry/merge. Over HTTP this is `409 Conflict` (or `412 Precondition Failed` with `If-Match`/ETag).

Details:
- The check and the write are **one atomic statement**, so there's no read-then-write window.
- Always bump the version in the same `UPDATE`.
- A `updated_at` timestamp can play the same role, but a counter has no clock-resolution ties.
- Every writer must follow the protocol; a raw `UPDATE` that ignores `version` breaks it.

## Challenge

`updatePrice(variantId, newPriceCents, expectedVersion)` returns `{ ok: true, version }` (with the new version) when the
update applied, or `{ ok: false }` when the version didn't match or the variant doesn't exist. Use a single `UPDATE`;
do not read first.

## Run
`npm run challenge:sql-transactions -- 03-`
