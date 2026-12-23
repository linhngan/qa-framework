# SCRUM-29 variants and stock: designer A proposal

- Run: `T08B-20261223-2310`, designer A, `test-designer` agent (tools `Read, Grep, Glob, mcp__jira__jira_get_issue`). Started 16:11:15 UTC, stopped 16:13:08 UTC (2026-12-23, `.claude/fleet-log.txt`, ignored); 26 tool calls. No Jira call reported; no file written.
- Input: given inline in the launch text (no input file); focus set by the main conversation from the reviewed T08B plan, not chosen by the person. Committed catalog `d67efb2`.
- Saved by the main conversation (rule 45, T6). The designer did not write this file.
- Status: returned, not yet reviewed. Keep/change/reject decisions belong in the T08B digest. `A-1` to `A-4` are temporary labels; no catalog ID is allocated and the catalog is unchanged.
- Below: the designer's reply, unchanged.

---

Run T08B-20261223-2310 · Designer A · SCRUM-29

**This is provisional.** No acceptance criterion is written for SCRUM-29. The main conversation set the focus, not the person. My instructions say to stop when no criterion is named. I continued only because the input names a seed-based focus. The person needs to confirm or replace this focus before the design is relied on. Each expected result below comes from a quoted source. Everything else is listed in OPEN QUESTIONS.

## 1. Sources read
- `.claude/rules/45-test-design.md` (loaded as project instructions) § T2: "**New**: a temporary label (`N1`, `N2`, …), never a TC ID"
- `.claude/rules/40-api-swagger.md` § A9: "The contract documents only a 200 response for most operations, so expected error statuses rest on requirements and open questions."
- `jira-seed/jira-seed.md` § table rows 33, 53–54: "| SCRUM-29 | Task | SCRUM-25 | Medium | qa-automation, store, ui | Automate store product detail + add-to-cart: variants, stock (UI) |"
- `jira-seed/jira-seed.md` § "SCRUM-29 — …" (lines 446–455): "TC-SUI-010..013. Answer-key ref: tests/store-ui/*, ProductPage."
- `jira-seed/jira-seed.json` § SCRUM-29 task (lines 1105–1141): "\"summary\": \"TC-SUI-012 — add to cart -> cart reflects the item (nav cart count / cart page)\""
- `vault/sources/database/starting-data.md` § Expected values at seed time: "| product_variants | 14 | Sold out: hoodie XL and the water bottle |"
- `vault/sources/database/starting-data.md` § Machine-readable values (`seed-facts`): "soldout.hoodie.xl	0	fixed"
- `vault/sources/database/starting-data.md` § How a fact finds its row: "Its `stock` (sold out = 0)."
- `vault/wiki/01-framework/db-map.md` § products: "| price_cents | integer | no | — | check: ≥ 0 |"
- `vault/wiki/01-framework/db-map.md` § product_variants: "| stock | integer | no | `0` | check: ≥ 0 |"
- `test-design/contract/README.md` § openapi-dev-2026-12-23.json: "Requested: 2026-12-22T17:46:09.639Z … SHA-256 `8f2ef695…c83350`"
- `test-design/contract/openapi-dev-2026-12-23.json` § `GET /api/products/{slug}`: "\"summary\":\"Get a product with its variants\" … \"responses\":{\"200\":{\"description\":\"Default Response\"}}"
- same file § `POST /api/cart/items`: "\"required\":[\"variant_id\"] … \"qty\":{\"type\":\"integer\",\"minimum\":1,\"default\":1}"
- same file § `POST /cart/add`: "\"/cart/add\":{\"post\":{\"responses\":{\"200\":{\"description\":\"Default Response\"}}}}"
- `vault/sources/test-catalog/index.md` § Legend: "**Gap**: the ID exists in the seed but has no implementation in this repo."
- `vault/sources/test-catalog/index.md` § IDs: "Next free: **TC-API-078**, **TC-UI-065**, **TC-DB-039**, **TC-SDB-023**."
- `vault/sources/test-catalog/index.md` § Baseline map / Deferred: "The other TC-UI cases, TC-DB cases (optional direct database tests) and the store families (TC-SUI, TC-SAPI, TC-SDB)."
- `vault/sources/test-catalog/index.md` § OPEN QUESTIONS: "| Q16 | **Partly answered 2026-12-21:** the person approved a mapping …"
- `vault/sources/test-catalog/database.md` § store rows: "| TC-SDB-002 | Store seed facts: prices, sold-out variants, coupons | … | Gap (script written, not run) |"
- Jira: not read. A live read was not approved for this run, so SCRUM-29 was **not checked against live Jira**. The seed text is a 2026-09-16 snapshot.

How I read the contract: the snapshot is one line. I read only those three operations with Grep `-o` windows of up to about 300 characters. I avoided the login example on purpose, because it holds the demo account's values.

## 2. Focus
There is no written acceptance criterion. The input names the seed's wording as the focus:
- Task title: "Automate store product detail + add-to-cart: variants, stock (UI)"
- SCRUM-49: "TC-SUI-010 — renders image, title, price, description, variant-select, qty-input, add-to-cart" (env-dev-prod)
- SCRUM-50: "TC-SUI-012 — add to cart -> cart reflects the item (nav cart count / cart page)" (env-dev)

The seed range "TC-SUI-010..013" also names 011 and 013, but no subtask defines them.

## 3. Risks
- A shopper sees a wrong price, or the wrong variant's price, and buys at a price they did not expect.
- A sold-out variant (hoodie XL, every bottle variant) can still be added. The user is promised stock that does not exist, or the order fails later.
- Add-to-cart appears to work but the cart is unchanged, or the cart holds the wrong variant or quantity. This is silent data loss.
- Invalid quantities (0, negative) are accepted.
- Shared dev data: add-to-cart writes cart rows on a shared database where carts are 0 at seed time. Leftover rows, or a stock change caused by adding to the cart, would affect other users and the TC-SDB checks.
- Authorization: whether a guest can add to cart, or reach another user's cart, is not documented.

## 4. Techniques
- **States and transitions:** the cart goes from empty to holding an item, and that change is the whole point of SCRUM-50.
- **Boundary values:** the contract sets `qty` to "minimum 1". 1 and 0 are the edges, and stock 0 is the sold-out edge.
- **Input groups:** a variant in stock against a sold-out one, and a product with some variants sold out (hoodie) against one with all sold out (bottle). These are different user situations.
- **Data integrity:** the shown price and the line added to the cart must match the seeded product and the chosen variant.
- **Async behaviour:** the navigation cart count updates after a request. The test must wait for that state, not for a fixed time (rule 40 A6, no `waitForTimeout`).

I left out authorization, validation messages and idempotency as techniques. No source states an expected result for them, so they are open questions (Q-A3, Q-A5, Q-A6).

## 5. Conditions

| Label or ID | Status | Condition | Technique | Expected (source) | Catalog | Implemented test | Last result |
|---|---|---|---|---|---|---|---|
| A-1 | New | Product detail page for a seeded product shows image, title, price, description, variant select, quantity input and add-to-cart control | Input groups (product with several variants) | All seven elements present (seed SCRUM-49 summary; seed only, not live Jira) | none (TC-SUI not in catalog, index.md § Deferred) | not found | none |
| A-2 | New | The price shown on a product detail page matches the seeded price | Data integrity | The product's `price_cents`, e.g. tee 2500 (starting-data § Expected values; `price.tee 2500 fixed`). How cents are displayed is not stated (Q-A2) | none | not found | none |
| A-3 | New | Choosing an in-stock variant and adding it changes the cart: the nav cart count and the cart page show the item | States and transitions; async behaviour | "cart reflects the item (nav cart count / cart page)" (seed SCRUM-50, env-dev). By how much the count changes, and what the cart line shows, is not stated (Q-A4). Dev only; it writes cart data (G2–G3, rule 40 A4) | none | not found | none |
| A-4 | New | API add with the smallest valid quantity: `POST /api/cart/items` with an in-stock `variant_id` and `qty` 1 | Boundary values | 200 (contract snapshot 2026-12-23: only 200 documented; `qty` minimum 1, default 1). Response shape not documented. Dev only. This is API level and may belong to a future TC-SAPI case, not to this UI task (Q-A8) | none | not found | none |
| TC-SDB-002 | Gap (catalog: "script written, not run") | Precondition for A-2 and the sold-out questions: seeded prices and sold-out stock are as stated | Data integrity | 8 prices; hoodie XL and every bottle variant at stock 0; no other variant sold out (database.md TC-SDB-002; starting-data `seed-facts`) | database.md, Gap | not found in `tests/` (catalog names `scripts/seed-integrity.sh`, a DB script, not a test) | none in the sources read (see Q-A10) |

No item is Covered. No catalog ID has the same meaning as A-1 to A-4.

## 6. OPEN QUESTIONS
- **Q-A1 No acceptance criterion; focus not chosen by the person.** The SCRUM-29 description is only "TC-SUI-010..013. Answer-key ref: tests/store-ui/*, ProductPage." (jira-seed.json line 1107). Found in the input and the seed.
- **Q-A2 Price display.** The starting data gives `price_cents` (for example 2500), but no source says how the UI formats it (for example "$25.00"). A-2 cannot assert a display string until this is answered. Found in starting-data § Expected values and db-map § products.
- **Q-A3 Sold-out behaviour (the "stock" in the title).** No source says what the detail page does for a variant with `stock` 0. The variant could be disabled, labelled, or rejected on add, and the error is unknown. The same is unknown for a product whose variants are all sold out (bottle). Candidate conditions A-5 (hoodie XL) and A-6 (bottle) wait on this. Found in the seed title and in starting-data `soldout.hoodie.xl`, `soldout.bottle.all`.
- **Q-A4 What "cart reflects the item" means.** Does the nav count go up by 1, or by the quantity? Does the cart line show variant, quantity and price? Is the cart for a guest or a signed-in user? Found in seed SCRUM-50.
- **Q-A5 Invalid quantity.** The contract sets `qty` minimum 1 and `variant_id` required. No error status or body is documented (rule 40 A9; catalog Q2 is the same issue for the blog API). Quantity above stock: there is no documented maximum. Candidate condition A-7 (qty 0 or missing `variant_id` rejected) waits on this. Found in the contract `POST /api/cart/items`.
- **Q-A6 Adding the same variant twice.** One line with a higher quantity, or two lines? Not stated anywhere. Found in the seed and the contract (neither says).
- **Q-A7 Stock and adding to the cart.** Does adding to the cart lower `product_variants.stock`? If it does, A-3 on shared dev would change a `fixed` fact and make TC-SDB-002 fail. Cleanup is also not covered by D3–D5, which talk about `qa-auto-` named records, and cart lines have no name. Found in starting-data § Machine-readable values and the rule text.
- **Q-A8 Which add path the UI uses.** The UI may use the page route `POST /cart/add` (only 200, no body documented) or `POST /api/cart/items`. Should API cases (A-4) be in this UI task at all, or in the TC-SAPI family? Found in the contract.
- **Q-A9 Unknown slug, and inactive or imageless products.** `GET /api/products/{slug}` documents only 200. `products.active` and nullable `image_url` exist (db-map § products), but no source states the expected detail page for them. A-1's "renders image" may not hold for a product without an image.
- **Q-A10 Undefined seed IDs.** The seed range names TC-SUI-010..013, but subtasks define only 010 and 012. What are 011 and 013? Found in jira-seed.md lines 450–455.
- **Q-A11 Catalog conflicts for TC-SDB:**
  - index.md § Deferred lists "the store families (TC-SUI, TC-SAPI, TC-SDB)" as deferred, yet the § Baseline map row and database.md define TC-SDB-001, 002, 003, 020 and 021.
  - The § Legend defines Gap as "no implementation in this repo", but TC-SDB-002 has a script (`scripts/seed-integrity.sh`).
  - Separately, the git log message for 92e8196 reads "seed 39/39 pass on the shared DB". The committed catalog (d67efb2) still says "not run". I did not read the evidence file, which is not a listed source, so that result is not confirmed here.
- **Q-A12 Seed age.** The seed is a 2026-09-16 snapshot (imported 2026-10-19), and SCRUM-29 was not read live. I could not compare it with Jira's `updated` date. Catalog Q14 asks the same for SCRUM-16 to 18. This question is still open from the input.
- **Q-A13 Seed "Answer-key ref"** (tests/store-ui/*, ProductPage) does not exist in this repo. A Grep of `tests/` for TC-SUI, product, /shop and /cart found nothing. It is not a source. This question is still open from the input.
- **Q-A14 Rule 45 T7 and the contract README disagree.** `test-design/contract/README.md` § Change note says T7 was tightened to "never commit a snapshot JSON" in 674c2ed, and that T7 has an out-of-date ⚠️ line. The rule 45 text loaded in this session says only "saves it unchanged", with no such line. One of the two is out of date.
- **Q-A15 Store mapping.** The store mapping (how a fact finds its row) was approved by the person, not the mentor. This is catalog Q16, still open. It affects A-2 and TC-SDB-002.

## 7. Not done
- No live Jira read (not approved), so the seed text is unverified.
- I did not read the whole contract, only the three listed operations. While reading `POST /api/cart/items` I also saw part of `/api/cart/items/{id}` (PATCH and DELETE summaries), which is not a listed source. I did not use it as an expected result.
- I did not open any evidence file, so there are no last results beyond "none".
- I did not open `test-design/designs/`, `records/` or `inputs/`, or anything about SCRUM-33 or SCRUM-37.
- I wrote, saved and changed nothing, and allocated no IDs.

Files referenced:
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/jira-seed/jira-seed.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/jira-seed/jira-seed.json
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/database/starting-data.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/wiki/01-framework/db-map.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/test-design/contract/README.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/test-design/contract/openapi-dev-2026-12-23.json
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/test-catalog/index.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/test-catalog/database.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/.claude/rules/45-test-design.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/.claude/rules/40-api-swagger.md
