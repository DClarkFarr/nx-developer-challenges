# 05 · The N+1 query  ★★

**Tables:** `orders`, `order_items`, `variants`.

## The challenge

`recentOrderSummaries(customerId, limit)` returns a customer's latest orders, each with its line items
(`sku` and `quantity`):

```ts
[{ orderId: 812, totalCents: 4200, items: [{ sku: 'SKU-17', quantity: 2 }, …] }, …]
```

It works, but it asks MySQL one question for the orders and **then one more question per order** for its items. With
10 orders that is 11 round trips; with a page of 100, 101. Rewrite it to use **at most 2 queries**, whatever the
number of orders. The result must stay identical.

Passes when: the output matches exactly and the function issues **≤ 2 statements**.

## Concepts

**N+1.** One query fetches N parent rows, then a loop issues one query per parent. It is the most common ORM-era
performance bug: each query is individually fast (indexed!), so nothing shows up in `EXPLAIN`. The cost is in
*round trips*: network latency + parse + plan + execute, paid N times. At 1 ms per round trip, 500 orders = half a second.

**Fix 1: JOIN.** One statement returns parent columns repeated per child row. You group the flat rows back
into nested objects in application code. Simple and one round trip, but parent columns are duplicated on every row.

**Fix 2: batch with `IN (…)`.** Query the parents, collect their ids, then query *all* children with
`WHERE order_id IN (?, ?, …)` and group in code. Two round trips, no duplication, and it works well when children are wide
or when you want to paginate parents independently of children.

**Detecting it.** Count queries per request (this harness does), turn on the slow/general query log, or use your ORM's
logging. A page endpoint that fires dozens of near-identical statements is the signature.

**Drizzle note.** Relational queries (`db.query.orders.findMany({ with: { items: true } })`) do this batching for you,
but only if the relations are declared in the schema. Knowing what they generate is the point of this exercise.

**Order is part of the contract.** Orders are newest first; items within an order are by `order_items.id`. Grouping in code
is deterministic only if you keep the SQL `ORDER BY`.

## Hints

<details><summary>Hint 1</summary>Collect <code>orders.map(o => o.id)</code> and fetch every item in a single query.</details>
<details><summary>Hint 2</summary>Group the item rows into a <code>Map&lt;orderId, items[]&gt;</code>, then map the orders. Don't forget the empty-list case.</details>
