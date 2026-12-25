# SCRUM-33 products listing: designer B proposal

- Run: `T08B-20261223-2310`, designer B, `test-designer` agent (tools `Read, Grep, Glob, mcp__jira__jira_get_issue`). Started 16:11:15 UTC, stopped 16:13:36 UTC (2026-12-23, `.claude/fleet-log.txt`, ignored); 29 tool calls. No Jira call reported; no file written.
- Input: given inline in the launch text (no input file); focus set by the main conversation from the reviewed T08B plan, not chosen by the person. Committed catalog `d67efb2`.
- Saved by the main conversation (rule 45, T6). The designer did not write this file.
- Status: returned, not yet reviewed. Keep/change/reject decisions belong in the T08B digest. `B-1` to `B-16` are temporary labels; no catalog ID is allocated and the catalog is unchanged.
- Below: the designer's reply, unchanged.

---

Run T08B-20261223-2310 · Designer B · SCRUM-33

Design mode, text only. I wrote, saved and changed nothing. I did not call Jira and allocated no IDs.

**Summary:** No sources give acceptance criteria. The OpenAPI contract documents the query parameters but no response body and no error status. The catalog has no store API cases yet. So I found nothing Covered and no Gap: all 16 conditions are new proposals (B-1 to B-16). Three things need an answer before most assertions can be written:
- **What should `pageSize=51` do?** The seed says it is clamped to 50, but the contract declares `maximum: 50` (OQ-1).
- **Can tests assert `total=8`?** The starting data says product counts are shared data that can change (OQ-2).
- **What do the response bodies look like?** The contract documents no body or error status for these paths (OQ-3).

## 1. Sources read
- `.claude/rules/45-test-design.md` (in my instructions, and lines 37–42 checked with Grep): "Never commit a snapshot JSON: the served examples include the course demo account's values".
- `.claude/rules/40-api-swagger.md` § A1–A9: "Never invent an endpoint, field, status or limit."
- `jira-seed/jira-seed.md` § SCRUM-33 row (line 37) and § SCRUM-33 detail with subtasks SCRUM-57..66 (lines 495–512): "TC-SAPI-007 — pagination: ?page=2&pageSize=3 slices; pageSize=51 clamped to 50; page=0 rejected". This is the seed snapshot of 2026-09-16; I did not check it against live Jira.
- `jira-seed/jira-seed.json` § SCRUM-33 task (lines 1286–1298): "description": "TC-SAPI-001..010. Answer-key ref: tests/store-products/*."
- `vault/sources/database/starting-data.md` § Expected values, § `seed-facts`, § How a fact finds its row: "Prices in cents: tee 2500, hoodie 4500, mug 1200, stickers 600, cap 2000, tote 1500, bottle 1800, notebook 900".
- `vault/wiki/01-framework/db-map.md` § products (lines 98–110): "category | text | no | `'apparel'` | check: `apparel`, `drinkware`, `stickers` or `accessories`".
- `test-design/contract/README.md`: "Requested: 2026-12-22T17:46:09.639Z … SHA-256 `8f2ef695…`". I did not recompute the hash because I have no shell.
- `test-design/contract/openapi-dev-2026-12-23.json` § `GET /api/products` and § `GET /api/products/{slug}`, plus `components`: "Supports ?page, ?pageSize, ?search, ?category, ?sort, ?min_price, ?max_price, ?in_stock, ?delay." I read only these parts with bounded Grep and did not open the login example.
  - page: integer, min 1, default 1.
  - pageSize: integer, min 1, max 50, default 12.
  - search: string.
  - category: enum apparel, drinkware, stickers, accessories.
  - sort: enum newest, price_asc, price_desc, name. No default is stated.
  - min_price and max_price: integer, described as "cents".
  - in_stock: boolean.
  - delay: integer, described as "artificial delay in ms (capped)".
  - Responses: only `"200":{"description":"Default Response"}`, and `"schemas":{}`.
- `vault/sources/test-catalog/index.md` § Legend, § IDs, § Baseline map, § OPEN QUESTIONS (and the line 69 deferral): "The other TC-UI cases, TC-DB cases (optional direct database tests) and the store families (TC-SUI, TC-SAPI, TC-SDB)."
- `vault/sources/test-catalog/database.md` § IDs and § Cases rows TC-SDB-001..003, 020, 021: "TC-SDB-002 | Store seed facts: prices, sold-out variants, coupons … | Gap (script written, not run)".
- Grep of `tests/` for `TC-SAPI`, `/api/products`, `products` and `store`: no matches.

## 2. Focus
No acceptance criterion is written. The main conversation set the focus from the seed title, not the person: "Automate store products API: listing/filter/sort/paginate/detail", narrowed to the listing's filter, sort and pagination (seed TC-SAPI-001..007).

Left out of this design:
- TC-SAPI-008 (delay): async behaviour, not filter, sort or pagination.
- TC-SAPI-009 and 010 (product detail).

**Decision for the person:** confirm this focus. Per my instructions, a design with no named acceptance criterion should stop until the person chooses. I continued only because the run input set the focus explicitly.

## 3. Risks
- Inactive products leak into the public listing. The seed says "active only", and `products.active` exists in the database.
- Filters return wrong items. Examples: the price range is off by one at the edges, `in_stock` shows a product that cannot be bought (the water bottle), or `category` lets other categories through.
- Sort order is wrong. The shop then shows the wrong "cheapest" or "newest" product first.
- Pagination duplicates or skips products across pages, or `total`/`totalPages` disagree with the items. Users then miss products.
- Bad input (pageSize over 50, page 0, an unknown category) is silently accepted or causes a server error, instead of being rejected or clamped consistently.
- Tests become fragile: the products table is shared, so asserting exact counts on dev turns data drift into false failures.

## 4. Techniques
- **Boundary values:** pageSize 50/51 and page 0/1 are contract limits, and the price filter edges 1500 and 2500 sit exactly on seeded prices (tote and tee).
- **Input groups:** each category enum value, each sort value, and a search that matches versus one that does not behave as separate classes.
- **Validation:** out-of-range or out-of-enum values must be rejected or clamped as stated.
- **States:** in-stock, partly sold out (hoodie XL) and fully sold out (bottle) decide what `in_stock=true` returns.
- **Data integrity:** paging metadata must agree with the items, and pages must not overlap or leave gaps.

Not used:
- Authorization: no source gives a role difference for the listing.
- Idempotency: no write.
- Async behaviour: delay is out of focus.

## 5. Conditions

The values below hold for every row, so they are stated once here:
- **Status:** New.
- **Technique:** shown in brackets after the condition.
- **Catalog:** none. TC-SAPI is not in the catalog (index.md line 69), and seed TC numbers are not catalog IDs.
- **Implemented test:** not found (Grep of `tests/`).
- **Last result:** none.

| Label | Condition [technique] | Expected (source) |
|---|---|---|
| B-1 | `GET /api/products` with no parameters returns the paging envelope with default page and size [validation: shape] | 200. Fields `items, page, pageSize, total, totalPages` (seed SCRUM-57). pageSize 12 (seed; contract default 12). page 1 (contract default). Body schema not in the contract (OQ-3). `total=8` is not asserted exactly (OQ-2). |
| B-2 | Every listed item is an active product [data integrity, exposure] | "active only" (seed SCRUM-57); `products.active` boolean, default true (db-map). How to observe it, and whether an inactive row exists to test against: OQ-4. |
| B-3 | `?search=hoodie` narrows the list to items whose name or description matches [input groups] | 1 match (seed SCRUM-58). The hoodie exists at 4500 (starting data). |
| B-4 | `?category=apparel` returns only apparel items [input groups] | Only apparel (seed SCRUM-59); apparel is in the contract enum. Which seeded products are apparel is not stated (OQ-5). |
| B-5 | A category outside the enum is rejected [validation] | Seed SCRUM-59 says 400, but the contract documents no 400 (OQ-3). Do not settle by observation (rule 40, A5). |
| B-6 | `?sort=price_asc`: items in non-decreasing `price_cents`, first item the sticker pack [input groups, data integrity] | "order correctly (assert first item)" (seed SCRUM-60). Lowest seeded price is stickers 600 (starting data, fixed). |
| B-7 | `?sort=price_desc`: items in non-increasing price, first item the hoodie [input groups] | Seed SCRUM-60. Highest seeded price is hoodie 4500 (starting data). |
| B-8 | `?sort=name` orders items by name [input groups] | Seed SCRUM-60. First item and collation not derivable (OQ-6). |
| B-9 | `?sort=newest` orders by recency [input groups] | Seed SCRUM-60. `products.created_at` exists (db-map). Ordering and ties: OQ-6. |
| B-10 | `?min_price=1500&max_price=2500`: every item priced within the range; mug 1200, hoodie 4500, notebook 900 and stickers 600 absent [boundary values] | "filters by cents range" (seed SCRUM-61). Prices from starting data. Whether the edges are included (tote 1500, tee 2500): OQ-7. |
| B-11 | `?in_stock=true` excludes the fully sold-out water bottle [states] | "water bottle absent" (seed SCRUM-62). Bottle: every variant at stock 0 (starting data, `soldout.bottle.all`). Whether the partly sold-out hoodie stays: OQ-8. |
| B-12 | `?page=2&pageSize=3` returns the 4th–6th items of the same ordering, and echoes page 2 and pageSize 3 [boundary values, data integrity] | "slices" (seed SCRUM-63). The base order is not stated because the contract gives no `sort` default (OQ-9). |
| B-13 | Paging through all pages with pageSize 3 yields each product exactly once; the item count equals `total`, and the page count equals `totalPages` [data integrity] | Follows from the seed envelope and "slices". The formula for `totalPages` is not stated (OQ-3). |
| B-14 | `pageSize=50` is accepted [boundary values] | Contract `maximum: 50`. |
| B-15 | `pageSize=51` [boundary values, validation] | **Conflict.** Seed SCRUM-63 says "clamped to 50"; the contract declares maximum 50. Expected not settled (OQ-1). |
| B-16 | `page=0` is rejected [boundary values, validation] | "page=0 rejected" (seed SCRUM-63); contract `minimum: 1`. Status not stated (OQ-3). |

Run constraints (rule 01): all of these are read-only GET requests. The seed labels them env-dev-prod, but prod runs only on explicit request (CLAUDE.md).

## 6. OPEN QUESTIONS
- **OQ-1 (conflict):** what should `pageSize=51` do? Seed SCRUM-63 (`jira-seed/jira-seed.md` line 509) says "clamped to 50". The contract (`openapi-dev-2026-12-23.json`, `GET /api/products`, `pageSize` `"maximum":50`) suggests schema rejection. Catalog Q2 (index.md line 86) recorded `pageSize=51` → 400 `FST_ERR_VALIDATION` on 2026-12-19, but for the blog list, not products. Which source is the contract?
- **OQ-2 (conflict):** can a test assert `total=8`? Seed SCRUM-57 says "total=8". Starting data marks `count.products` as `drift`, and the catalog (§ Starting data, line 76) says it is "Not an exact count for application tests (P8)". Should application tests assert 8, or only internal consistency (B-13)?
- **OQ-3 (gap):** the contract gives only "200 Default Response" for both paths and `components.schemas` is empty. Missing:
  - the envelope and item field names (for example how price, category, active and stock appear on an item);
  - error statuses and bodies for bad category, page=0 and pageSize;
  - the `totalPages` formula.

  This extends catalog Q2 and Q10 to the store.
- **OQ-4:** how can a test show that inactive products are excluded? The response field for `active` is undocumented, and the starting data names no inactive product. Creating one would change shared store data and needs approval (G4, D6).
- **OQ-5:** which seeded products are in which category? The starting data gives prices only. Reading `products.category` from the database is not among the columns approved in rule 30 DB3.
- **OQ-6:** for `sort=name`, which collation and case rule apply, and which product comes first (full product names are not in the sources)? For `sort=newest`, is it `created_at` descending, and how are equal seed timestamps ordered?
- **OQ-7:** are `min_price` and `max_price` inclusive? This decides whether the tote (1500) and tee (2500) appear. Also undefined: `min_price > max_price`, negative values, and only one bound given.
- **OQ-8:** does `in_stock=true` mean "at least one variant with stock > 0"? This decides whether the hoodie (XL sold out, other variants in stock) is listed. Seed SCRUM-62 says "fully-out-of-stock" but does not define it.
- **OQ-9:** what is the default sort when `sort` is omitted? It is needed for B-12. The contract gives no default.
- **OQ-10:** several behaviours are not stated anywhere:
  - a search with no match (empty `items`, `total` 0?);
  - whether search is case-insensitive;
  - a page beyond the last;
  - `pageSize=0`;
  - an invalid `sort` value (the contract has an enum, but the status is undocumented);
  - whether `total` counts filtered or all products.
- **OQ-11:** has SCRUM-33 been re-read from live Jira? Not in this run: the seed is a 2026-09-16 snapshot imported 2026-10-19. This is the store-side equivalent of catalog Q14.
- **OQ-12:** the seed's "Answer-key ref: tests/store-products/*" (`jira-seed.json` line 1291) does not exist in this repo. I did not use it as a source or as coverage.
- **OQ-13 (possibly out of date):** the TC-SDB rows in `database.md` (lines 20–24) and the index baseline map (line 56) say "Gap (script written, not run)". The session's git log (commits d67efb2 and 92e8196, not opened as sources) reports "fence 91/91 and seed 39/39 pass on the shared DB, 6 shared-data counts drift". Is the catalog behind? This matters if TC-SDB-002 prices are used as the expected values for B-6, B-7 and B-10.
- **OQ-14 (possibly out of date):** the T7 ⚠️ line in rule 45 (line 42) says "no `.gitignore` entry". `test-design/contract/README.md` (line 18) says `.gitignore` has since gained `test-design/contract/*.json`. The copy of rule 45 in my instructions also differs from the file on disk: it lacks lines 40 and 42.
- **OQ-15:** should a store API family exist in the catalog (TC-SAPI), and should seed numbers 001–010 be reused with their seed meaning (rule 40, A7)? The catalog defers it (index.md line 69). New IDs are allocated only at an approved save.
- **OQ-16 (carried from the input):** there are no store tests in this repo, and product counts can drift (`starting-data.md` § Source).

## 7. Not done
- `vault/sources/jira/task03-access.md` § Key resolution: named in the input as the basis for the key, but not in its read list, so not opened.
- No Jira read (not approved for this run).
- Contract: I read only the two product paths and `components`, by bounded Grep, and did not recompute its SHA-256 (no shell).
- `vault/sources/test-catalog/blog-api.md` and `blog-ui.md`: not opened (not listed).
- No evidence files searched, since no implemented test exists.
- TC-SAPI-008 (delay), 009 and 010 (detail) are out of focus.

Relevant paths:
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/jira-seed/jira-seed.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/jira-seed/jira-seed.json
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/database/starting-data.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/wiki/01-framework/db-map.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/test-design/contract/openapi-dev-2026-12-23.json
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/test-design/contract/README.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/test-catalog/index.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/test-catalog/database.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/.claude/rules/45-test-design.md
- /Users/ngannguyen/Documents/testing/codemify/qa-framework/.claude/rules/40-api-swagger.md
