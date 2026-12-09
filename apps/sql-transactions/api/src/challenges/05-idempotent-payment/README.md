# 05 · Idempotent payments  ★★★

**Topic:** idempotency keys, unique constraints as the arbiter · **Page:** Lab → Idempotent payment

## Concepts

**Why retries are dangerous.** Networks fail *after* the server did the work: the client times out, doesn't know whether
the charge happened, and retries. Without protection the customer is charged twice. Queues and webhooks are also
"at-least-once": the same message can arrive twice.

**Idempotent** = doing it N times has the same effect as doing it once. For "create a payment" that doesn't come for free,
so the client sends an **idempotency key** (a unique id per *intended* payment; over HTTP the `Idempotency-Key` header).
The server remembers it:
- first request with a key → do the work, store the key with the result
- same key again → **don't** repeat the work; return the stored result (mark it as a replay)
- same key with a *different* payload → that's a client bug; reject it (HTTP 409/422)

**Let the database be the referee.** The naive approach is "SELECT by key; if none, INSERT". Two concurrent requests
both see "none" and both insert. The fix is a **UNIQUE index on the key** (`transactions.idempotency_key`) and
*insert first*:
1. `INSERT` the payment. The unique index lets exactly one concurrent insert win (others wait for it, then fail with
   `ER_DUP_ENTRY`, errno 1062).
2. On duplicate-key error → `SELECT` the existing row by key and return it as a replay.

The unique index makes "check + create" a single atomic step. Don't rely on application-level checks for correctness.

More production notes: store the key together with a hash of the request; give keys a TTL (e.g. 24 h); make the *response*
replayable too; in a real gateway integration the key is also passed to the provider.

## Challenge

`recordPayment({ orderId, amountCents, idempotencyKey })` inserts a succeeded `charge` row in `transactions`
carrying the key, and returns `{ transactionId, replayed }`:
- first call with a key → `replayed: false`
- repeat with the same key → the **same** `transactionId`, `replayed: true`, no new row
- same key but a different `orderId` or `amountCents` → throw an `Error` whose message mentions "different"
- 5 concurrent calls with one key → exactly one row, all return the same id, exactly one has `replayed: false`

Hint: `isDuplicateKey(e)` from `@dc/challenge-kit` recognises the duplicate-key error for both mysql2 and Drizzle.

## Run
`npm run challenge:sql-transactions -- 05-`
