# 04 · Search without scanning  ★★★

**Table:** `products` (100,000 rows in the dev database). Names look like `Alpine Beanie 4821`.

## The challenge

`searchProducts(term)` finds products whose name contains every word of the search term, e.g. `"Alpine Beanie"`.
It is implemented with `name LIKE '%Alpine Beanie%'`, which **cannot use any B-tree index** and reads the whole
table. Replace it with a **FULLTEXT index and `MATCH … AGAINST`**.

You must change **both** the query and the `indexes` declaration (`CREATE FULLTEXT INDEX ft_…`). Passes when: the
result equals what the `LIKE` returns, at most **5,000 rows** are read, and `EXPLAIN` shows
`access: fulltext`.

## Concepts

**Why a leading wildcard kills indexes.** A B-tree is sorted by the *start* of the string. `LIKE 'Alp%'` is a range
(`'Alp' ≤ x < 'Alq'`) and can use an index; `LIKE '%pine%'` could match anywhere, so every row must be tested.
Wrapping the column in a function (`LOWER(name)`) has the same effect (see challenge 06).

**FULLTEXT index.** InnoDB tokenises text into words and stores an *inverted index*: word → list of rows containing
it. A search looks up each word and intersects the lists: cost depends on the number of matches, not the table size.

**`MATCH (col) AGAINST (… IN BOOLEAN MODE)`.** Boolean mode lets you require words: `+Alpine +Beanie` means *both*
must appear; `-word` excludes; `word*` is a prefix search. Natural-language mode (the default) ranks by relevance
instead and ignores very common words.

**Limits to know.** Matching is by whole *words*, not substrings (searching `lpine` finds nothing). Words shorter
than `innodb_ft_min_token_size` (3) and stopwords ("the", "and") are not indexed. Results are not updated until the transaction
commits. For substring search on short fields you may prefer an `ngram` parser, or a dedicated search engine
(Elasticsearch, Meilisearch) once search becomes central.

**Trade-off.** FULLTEXT indexes are bigger and slower to maintain than B-trees. Use them where text search
really is the access path.

## Hints

<details><summary>Hint 1</summary>Turn <code>"Alpine Beanie"</code> into <code>"+Alpine +Beanie"</code> (split on spaces).</details>
<details><summary>Hint 2</summary>
<code>SELECT id, name FROM products WHERE MATCH(name) AGAINST (? IN BOOLEAN MODE) ORDER BY id</code> plus
<code>CREATE FULLTEXT INDEX ft_products_name ON products (name)</code>. In Drizzle use <code>sql`MATCH(${products.name}) AGAINST (${boolean} IN BOOLEAN MODE)`</code> inside <code>.where()</code>.
</details>
