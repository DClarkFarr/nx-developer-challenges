# 04 · Upsert daily sales stats  ★★☆

**Topic:** `INSERT … ON DUPLICATE KEY UPDATE`, atomic counters · **Page:** Lab → Upsert

## Concepts

**Upsert** = "insert, or update if it already exists". Doing it as *SELECT, then INSERT or UPDATE* is a race: two
requests both see "no row" and both insert (one fails, or you get duplicates).

MySQL's atomic upsert:
```sql
INSERT INTO daily_variant_stats (day, variant_id, units_sold, revenue_cents)
VALUES (?, ?, ?, ?) AS new                                  -- row alias (MySQL 8.0.19+)
ON DUPLICATE KEY UPDATE
  units_sold    = units_sold    + new.units_sold,
  revenue_cents = revenue_cents + new.revenue_cents;
```
- It needs a **PRIMARY KEY or UNIQUE index** to detect "duplicate". Here `(day, variant_id)` is unique
  (`uq_day_variant`).
- **Accumulate in SQL** (`col = col + x`), not by reading the value in app code. That keeps it atomic under concurrency.
- The older `VALUES(col)` function still works but is deprecated; prefer the alias form.
- `affectedRows` is 1 for a new row, 2 for an updated row, 0 if nothing changed. Don't use it as "did I insert".

**Look-alikes and why they differ**
| Statement | Behaviour | Pitfall |
|---|---|---|
| `INSERT IGNORE` | skips duplicates (and downgrades *other* errors to warnings) | silently hides real problems; can't accumulate |
| `REPLACE INTO` | **deletes** the old row then inserts a new one | new auto-increment id, fires delete triggers/cascades, loses columns you didn't supply |
| `ON DUPLICATE KEY UPDATE` | updates in place | the right tool for counters |

Drizzle: `db.insert(t).values({...}).onDuplicateKeyUpdate({ set: { col: sql`${t.col} + ${n}` } })`.

## Challenge

`recordSale({ day, variantId, units, revenueCents })` adds to `daily_variant_stats` for that day+variant:
create the row if it doesn't exist, otherwise add to `units_sold` and `revenue_cents`. It must stay correct when
called concurrently (the spec fires 5 at once).

## Run
`npm run challenge:sql-transactions -- 04-`
