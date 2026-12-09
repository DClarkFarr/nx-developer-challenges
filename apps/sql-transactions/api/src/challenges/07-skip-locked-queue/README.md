# 07 · Work queue with SKIP LOCKED  ★★★★

**Topic:** `SELECT … FOR UPDATE SKIP LOCKED`, concurrent workers · **Page:** Lab → Queue

> **Starts with a buggy implementation.** Several workers claim the *same* order.

## Concepts

**The queue-in-a-table pattern.** Orders with `status = 'paid'` are waiting to be fulfilled. A pool of workers each
repeatedly "claims" one, processes it and marks it `shipped`. The hard part is making sure **each order is claimed by
exactly one worker**.

**Why the naive way fails.** "SELECT the oldest paid order; then UPDATE it to shipped" is check-then-act (challenge 02):
five workers all SELECT the same oldest order before anyone updates it. All five "claim" it.

**Locking reads for queues**
| Clause | Behaviour when another transaction holds the row lock |
|---|---|
| `FOR UPDATE` | **waits** (workers queue up behind one row; throughput collapses) |
| `FOR UPDATE NOWAIT` | fails immediately with an error |
| `FOR UPDATE SKIP LOCKED` | **skips** locked rows and returns the next available one |

`SKIP LOCKED` (MySQL 8.0+) is the standard answer: each worker locks a *different* row, in parallel, no waiting:
```sql
START TRANSACTION;
SELECT id FROM orders WHERE status = 'paid' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED;
UPDATE orders SET status = 'shipped' WHERE id = ?;
COMMIT;
```
Notes:
- Claim and mark inside **one short transaction**. The lock is held until commit, so don't do the slow work (calling a
  carrier API) inside it. A common design claims (`paid → processing`, with a timestamp), commits, does the work, then
  marks done, and a sweeper re-queues rows stuck in `processing` (a "lease").
- Result is **not** a strict global order (skipped rows are taken by others). Fine for queues, wrong for ledgers.
- Returns zero rows when everything available is locked or done → the worker sleeps/polls.
- Delivery is at-least-once in real systems; make processing idempotent (challenge 05).

## Challenge

`claimNextOrder(workerId, hook?)` atomically claims the lowest-id order whose status is `'paid'`: set it to `'shipped'`,
insert a `logs` row (`entity_type='order'`, `entity_id` = the order id, `action='shipped'`, `payload` =
`{ "workerId": … }`), and return the order id, or `null` if there is nothing to claim.

The spec starts 6 workers at once against 6 paid orders (call `await hook?.()` right after you select the row, to simulate
work) and expects 6 distinct claimed ids, no `null`s, all orders shipped, 6 log rows, and a 7th claim returning `null`.

## Run
`npm run challenge:sql-transactions -- 07-`
