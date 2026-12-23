# Store cases

Store UI and store API cases for SCRUM-29, SCRUM-33 and SCRUM-37 (Week 3 T08B). Back to the [catalog](index.md) (sources, legend, baseline map, open questions). Rules: [40-api-swagger](../../../.claude/rules/40-api-swagger.md), [45-test-design](../../../.claude/rules/45-test-design.md). Saved 2026-12-24.

A definition only: no store test exists in this repo, and these cases are not part of the Blog baseline map (not counted in its 42 scenarios).

Sources:
- Seed: [jira-seed/jira-seed.json](../../../jira-seed/jira-seed.json) (readable copy: [jira-seed.md](../../../jira-seed/jira-seed.md)), snapshot 2026-09-16, imported 2026-10-19. **Not read live from Jira** (Q21). The seed's "Answer-key ref: tests/store-…" notes describe the course's reference implementation, not this repo, and are never used as coverage.
- Contract: [snapshot of 2026-12-22](../../../test-design/contract/README.md), `/api/docs/json` on dev (kept local, not committed). Only `200 "Default Response"` is documented for these paths, apart from the status codes named in the pay description.
- Data: [starting data](../database/starting-data.md) (prices, sold-out variants; shared data, counts drift) and the [database map](../../wiki/01-framework/db-map.md).
- Designs: [SCRUM-29](../../../test-design/designs/SCRUM-29-variants-stock-2026-12-23.md), [SCRUM-33](../../../test-design/designs/SCRUM-33-listing-2026-12-23.md), [SCRUM-37](../../../test-design/designs/SCRUM-37-payment-matrix-2026-12-23.md); review and decisions in the [T08B digest](../../../test-design/records/T08B-digest-2026-12-23.md).

## IDs
- Reused from the seed with their seed meaning: TC-SUI-010, TC-SUI-012, TC-SAPI-001 to TC-SAPI-007, TC-SAPI-050 to TC-SAPI-057 and TC-SAPI-070.
- New, allocated 2026-12-24 after the highest ID in each family in the seed (TC-SUI-051, TC-SAPI-073): TC-SUI-052 and TC-SAPI-074. Next free: TC-SUI-053, TC-SAPI-075.
- Status follows the catalog [legend](index.md#legend): **Gap** = the ID exists in the seed but has no implementation here; **New** = allocated here.

## Store UI (SCRUM-29)
| ID | Case | Source | Expected | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|
| TC-SUI-010 | Product detail page shows image, title, price, description, variant select, quantity input and add-to-cart | Seed SCRUM-49 | All seven elements present | Gap | — | Products without an image, and inactive products: Q18 |
| TC-SUI-012 | Adding an in-stock variant updates the cart (navigation cart count and cart page) | Seed SCRUM-50 | "cart reflects the item (nav cart count / cart page)"; the exact change and cart line content are not stated | Gap | Q18 (meaning of "reflects"; cleanup of cart rows on shared dev) | Writes cart data: dev only (G2, G3). Wait for the count to change, never a fixed time (rule 40, A6) |
| TC-SUI-052 | The price on a product detail page equals the seeded price of that product | [Starting data](../database/starting-data.md) `price.*` facts (for example tee 2500, fixed); TC-SDB-002 | The product's `price_cents` | New | Q18 (display format of cents) | TC-SUI-010 checks that a price is shown; this case checks its value |

## Store API (SCRUM-33, SCRUM-37)
| ID | Case | Source | Expected | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|
| TC-SAPI-001 | `GET /api/products` with no parameters returns the paging envelope, default page and size, active products only | Seed SCRUM-57; contract (page default 1, pageSize default 12) | 200; fields `items, page, pageSize, total, totalPages`; pageSize 12; page 1; every item active. **CONFLICT:** seed `total=8` against shared-data drift (Q19) | Gap | Q19 (body shape; how to observe "active") | Read-only GET |
| TC-SAPI-002 | `?search=hoodie` narrows the list by name or description | Seed SCRUM-58 | 1 match | Gap | — | Read-only GET |
| TC-SAPI-003 | `?category=apparel` returns only apparel; a category outside the enum is rejected | Seed SCRUM-59; contract enum `apparel, drinkware, stickers, accessories` | Only apparel. **CONFLICT:** seed "bad category -> 400"; the contract documents no 400 (Q2, Q19) | Gap | Q19 (category of each product) | Read-only GET |
| TC-SAPI-004 | `?sort=price_asc`, `price_desc`, `name` and `newest` order the list correctly | Seed SCRUM-60; starting data prices | Ordered by the sort; first item asserted (price_asc: stickers 600; price_desc: hoodie 4500) | Gap | Q19 (name collation, newest ordering and ties) | Read-only GET |
| TC-SAPI-005 | `?min_price=1500&max_price=2500` filters by price in cents | Seed SCRUM-61; starting data prices | Every item within the range; mug 1200, hoodie 4500, notebook 900 and stickers 600 absent | Gap | Q19 (whether the bounds are inclusive) | Read-only GET |
| TC-SAPI-006 | `?in_stock=true` excludes the fully sold-out product | Seed SCRUM-62; starting data `soldout.bottle.all` | Water bottle absent | Gap | Q19 (meaning of "in stock" for the partly sold-out hoodie) | Read-only GET |
| TC-SAPI-007 | Pagination slices and its limits | Seed SCRUM-63; contract (page minimum 1, pageSize maximum 50) | `?page=2&pageSize=3` returns the 4th–6th items and echoes page 2, pageSize 3; pageSize 50 accepted; page 0 rejected. **CONFLICT:** pageSize 51: seed "clamped to 50", contract `maximum: 50` (Q19) | Gap | Q19 (default sort; error status) | Read-only GET |
| TC-SAPI-074 | Paging through all pages yields each product exactly once, consistent with `total` and `totalPages` | Seed SCRUM-57 envelope and SCRUM-63 "slices" | No duplicate and no missing product across pages; item count equals `total`; page count equals `totalPages` | New | Q19 (`totalPages` formula) | Read-only GET; no exact count asserted (shared data) |
| TC-SAPI-050 | Paying a pending order with the approved test card | Seed SCRUM-88; contract pay description | 200; order paid; payment approved; stock decremented; cart ordered | Gap | Q20 (pending order from checkout, SCRUM-36; shared stock used up for good) | Dev only write (G2, G3, G4) |
| TC-SAPI-051 | Paying with the decline test card | Seed SCRUM-89; contract | 402 `payment_declined`; order failed; stock unchanged | Gap | Q20 (payment row written?) | Dev only write |
| TC-SAPI-052 | Paying with the gateway-error test card | Seed SCRUM-90; contract | 502 `gateway_error`; order stays pending | Gap | Q20 (stock and payment row) | Dev only write |
| TC-SAPI-053 | Paying with any card number outside the documented test cards | Seed SCRUM-91; contract ("rejected with 422 card_invalid before anything is saved") | 422 `card_invalid`; no payment row; order stays pending | Gap | Q20 (an approved, safe non-test number) | Never a real card (contract) |
| TC-SAPI-054 | Paying with a bad card format, a past expiry or a short CVV | Seed SCRUM-92 | 422 `card_invalid` with messages | Gap | Q20 (message shape; exact validation edges) | |
| TC-SAPI-055 | Paying an already-paid order again | Seed SCRUM-93 | 200; existing payment; no second stock decrement | Gap | Q20 (how the response identifies the existing payment) | Idempotency |
| TC-SAPI-056 | Paying an order ID that does not exist | Seed SCRUM-94 | 404 (seed only; the contract documents only 200) | Gap | Q20 (an ID guaranteed absent on shared data) | |
| TC-SAPI-057 | `?delay=` on pay is respected and capped | Seed SCRUM-95 | The response takes at least the requested time (rule 40, A6); cap value not documented | Gap | Q4, Q20 | |
| TC-SAPI-070 | The pay endpoint requires no authentication or ownership | Seed SCRUM-162; contract (no `security` on pay) | **CONFLICT / security:** the seed pins this as expected, but whether it is intended or a weakness is open; never a pass just because it is observed (rule 40, A5) | Gap | Q8 (second account for the ownership half), Q20 | |
