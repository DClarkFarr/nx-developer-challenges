# 01 · Place an order atomically  ★★★

**Topic:** transactions, `COMMIT` / `ROLLBACK`, all-or-nothing writes · **Page:** Checkout

## Concepts

**ACID.** A transaction groups statements so they behave as one unit:
- **A**tomic: all of it happens or none of it does.
- **C**onsistent: constraints still hold after it.
- **I**solated: concurrent transactions don't see each other's half-finished work (challenge 08).
- **D**urable: once committed, it survives a crash.

**Why you need one here.** Placing an order is several writes: decrement stock, insert the order, its items,
a payment record and a log row. If the 3rd write fails (say a variant is out of stock) and the first two stick,
you've got phantom stock removal or an order without lines. A transaction lets you undo everything.

```sql
START TRANSACTION;   -- or BEGIN
  UPDATE variants SET stock = stock - 2 WHERE id = 1;
  INSERT INTO orders …;
COMMIT;              -- make it permanent
-- on any error:  ROLLBACK;  -- undo every statement since START TRANSACTION
```

**Rules of thumb**
- MySQL (InnoDB) runs in **autocommit** by default: every statement is its own tiny transaction. `START TRANSACTION`
  turns autocommit off until `COMMIT`/`ROLLBACK`.
- **A transaction lives on ONE connection.** With a pool, `pool.query()` may use a different connection each call,
  so those statements would not be in your transaction. Use `const conn = await pool.getConnection()`, run
  everything on `conn`, then `conn.release()` in a `finally`.
- Always `ROLLBACK` in the `catch`, and always release the connection, even when it fails.
- Drizzle: `db.transaction(async (tx) => { … })` commits when the callback returns and **rolls back when it throws**.
  Use `tx`, never `db`, inside it (using `db` runs outside the transaction).
- **DDL** (`CREATE`, `ALTER`, `DROP`) commits implicitly. You can't roll it back.
- Keep transactions short and don't call slow external services (payment gateways, HTTP) while holding locks.
- **Lock rows in a consistent order** (e.g. by variant id) so two orders can't deadlock (challenge 06).
- Read a row's price/stock **inside** the transaction (and lock it with `FOR UPDATE`, challenge 02) rather than
  trusting values the client sent.

## Challenge

`placeOrder(customerId, items)` where `items = [{ variantId, quantity }]`. In one transaction:
1. For each item, lock the variant row (`SELECT … FOR UPDATE`), in ascending `variantId` order. If it doesn't exist or
   has less stock than requested, throw `InsufficientStockError(variantId)`.
2. Decrement its stock.
3. Insert the order (`status = 'paid'`, `total_cents` = sum of DB price × quantity), one `order_items` row per item
   (snapshotting `unit_price_cents`), a succeeded `charge` row in `transactions`, and a `logs` row
   (`entity_type='order'`, `action='placed'`).
4. Return `{ orderId, totalCents }`.

If **anything** fails, nothing may be left behind: stock, orders, items, transactions and logs all unchanged.
An empty `items` array is an error (check this before touching the database).

## Run
`npm run challenge:sql-transactions -- 01-`
