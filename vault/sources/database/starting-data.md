# Starting data (course seed)

Expected starting data of the course database, for Week 3 Task 07. Back to the [map](../../_map.md). Structure: [database map](../../wiki/01-framework/db-map.md). Access rules: [rule 30](../../../.claude/rules/30-db-postgres.md).

## Source
- The course seed files `db/seed.sql` and `db/seed-store.sql`, as stated in the Task 07 text pasted by Ngan Nguyen on 2026-12-20. Saved the same day.
- The seed files themselves are not in this repository and were not read. The figures below are the pasted values, not database reads.
- Shared database: counts can differ on the day. Record a difference with its date and time; never reset the database.

## Tables
12 tables: users, categories, articles, comments, products, product_variants, coupons, carts, cart_items, orders, order_items, payments.

## Expected values at seed time
| Table | Count | Facts |
|---|---|---|
| users | 4 | — |
| categories | 4 | — |
| articles | 7 | 6 published, 1 draft |
| comments | 4 | — |
| products | 8 | Prices in cents: tee 2500, hoodie 4500, mug 1200, stickers 600, cap 2000, tote 1500, bottle 1800, notebook 900 |
| product_variants | 14 | Sold out: hoodie XL and the water bottle |
| coupons | 3 | SAVE10 = 10 % off. WELCOME5 = $5 off from $25. EXPIRED10 = expired |
| carts | 0 | Empty at seed time |
| cart_items | 0 | Empty at seed time |
| orders | 0 | Empty at seed time |
| order_items | 0 | Empty at seed time |
| payments | 0 | Empty at seed time |

## Machine-readable values
The same seed values as the table above, for the Task 07 scripts to read instead of copying them. One line per value: key, expected value, kind.
- `drift`: a shared count that can change on the day. A difference is recorded with its date and time, never treated as a failure and never repaired.
- `fixed`: a seed fact. A difference is a data mismatch (the check fails), reported with its date and time and never repaired. The store tables are shared, so another user may have changed the value.

```seed-facts
count.users	4	drift
count.categories	4	drift
count.articles	7	drift
count.articles.published	6	drift
count.articles.draft	1	drift
count.comments	4	drift
count.products	8	drift
count.product_variants	14	drift
count.coupons	3	drift
count.carts	0	drift
count.cart_items	0	drift
count.orders	0	drift
count.order_items	0	drift
count.payments	0	drift
price.tee	2500	fixed
price.hoodie	4500	fixed
price.mug	1200	fixed
price.sticker	600	fixed
price.cap	2000	fixed
price.tote	1500	fixed
price.bottle	1800	fixed
price.notebook	900	fixed
soldout.hoodie.xl	0	fixed
soldout.bottle.all	0	fixed
soldout.others	0	fixed
coupon.save10.kind	percent	fixed
coupon.save10.value	10	fixed
coupon.save10.usable	yes	fixed
coupon.welcome5.kind	fixed	fixed
coupon.welcome5.value	500	fixed
coupon.welcome5.min_subtotal_cents	2500	fixed
coupon.welcome5.usable	yes	fixed
coupon.expired10.expired	yes	fixed
```

### How a fact finds its row
Proposed by Claude and approved by Ngan Nguyen on 2026-12-21, including the two readings marked *reading*. The mentor has not confirmed it. If a rule finds no row, or more than one, the check reports `identity-not-found`: the rule is wrong for this database, which is not the same as a data mismatch.

| Key | Row and value checked |
|---|---|
| `price.<word>` | The one product whose `name` contains `<word>` as a whole word, ignoring case (for example "Classic Tee" for `tee`; "Sticker Pack" does not match `stickers`). Its `price_cents`. |
| `soldout.<word>.<label>` | That product's variant with `label` equal to `<label>`, ignoring case. Its `stock` (sold out = 0). |
| `soldout.<word>.all` | Every variant of that product. The number with `stock` above 0 (sold out = 0). |
| `soldout.others` | Every variant not named by another `soldout` line. The number with `stock` 0 or below. *Reading:* the text's sold-out list is complete. |
| `coupon.<code>.kind`, `.value`, `.min_subtotal_cents` | The one coupon whose `code` equals `<code>`, ignoring case. The column of that name. |
| `coupon.<code>.usable` | `active` is true and `expires_at` is empty or later than now. *Reading:* a coupon listed without "expired" is usable. |
| `coupon.<code>.expired` | `expires_at` is set and earlier than now. |

The key `price.sticker` is singular although the text says "stickers": the only matching product is named "Sticker Pack Vol. 1" (read-only name lookup through the MCP server, 2026-12-21, approved by the person), and the whole-word rule does not match a plural against it. Renamed with the person's approval on 2026-12-21.

Not checked, recorded only: SAVE10's `min_subtotal_cents`, and EXPIRED10's `kind`, `value` and `active`. The text does not state them.

## How to use it
- These are reference values for the seed state, not guarantees about today's shared database. A check compares an observed value with this table and reports any difference with its date and time: a `drift` count as a recorded difference, a `fixed` fact as a failure. It never changes or resets data to make them match (rule 30, DB4 and DB6; guardrail G1).
- Reads stay within rule 30: aggregate counts and the facts above only, with no personal columns (DB3, DB4).
