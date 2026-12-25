# SCRUM-37 payment matrix and idempotency: designer C proposal

- Run: `T08B-20261223-2310`, designer C, `test-designer` agent (tools `Read, Grep, Glob, mcp__jira__jira_get_issue`). Started 16:11:15 UTC, stopped 16:13:51 UTC (2026-12-23, `.claude/fleet-log.txt`, ignored); 25 tool calls. No Jira call reported; no file written.
- Input: given inline in the launch text (no input file); focus set by the main conversation from the reviewed T08B plan, not chosen by the person. Committed catalog `d67efb2`.
- Saved by the main conversation (rule 45, T6). The designer did not write this file.
- Status: returned, not yet reviewed. Keep/change/reject decisions belong in the T08B digest. `C-1` to `C-9` are temporary labels; no catalog ID is allocated and the catalog is unchanged.
- The card numbers below are the contract's documented test cards, not real cards.
- Below: the designer's reply, unchanged.

---

Run T08B-20261223-2310 · Designer C · SCRUM-37

Design mode, text only. Nothing was written, saved or changed. Jira was not called (live read not approved). No final IDs allocated.

## 1. Sources read

- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/.claude/rules/45-test-design.md` § T1–T10 (loaded in context): "Never apply every technique to a story to look complete."
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/.claude/rules/40-api-swagger.md` § A1–A9: "The contract documents only a 200 response for most operations, so expected error statuses rest on requirements and open questions."
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/jira-seed/jira-seed.md` § SCRUM-37 row (line 41) and Subtask rows with parent SCRUM-37 (lines 92–99, 166), plus the SCRUM-37 section (lines 565–581): "TC-SAPI-055 — idempotency: paying an already-paid order -> 200, existing payment, no double stock decrement"
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/jira-seed/jira-seed.json` § SCRUM-37 task (lines 1783–1802): "TC-SAPI-050..057. Luhn + test-card outcomes, idempotent pay, stock decrement on approved."
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/database/starting-data.md` § Expected values at seed time, `seed-facts` block, How a fact finds its row: "product_variants | 14 | Sold out: hoodie XL and the water bottle"; "`soldout.others`	0	fixed"
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/wiki/01-framework/db-map.md` § Overview, `product_variants`, `orders`, `order_items`, `payments`: "status | text | no | — | check: `approved`, `declined` or `error`" (payments); Overview "payments | 6 | `order_id` → orders (cascade) | —" (no unique key)
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/test-design/contract/README.md` § openapi-dev-2026-12-23.json: "Requested: 2026-12-22T17:46:09.639Z … SHA-256 `8f2ef695…c83350`" (hash not re-checked, I have no shell).
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/test-design/contract/openapi-dev-2026-12-23.json` § `POST /api/checkout/{orderId}/pay`: "Test cards ONLY: 4242 4242 4242 4242 → approved (200); 4000 0000 0000 0002 → declined (402); 4000 0000 0000 0119 → gateway error (502). Any other card number — including a real one — is rejected with 422 card_invalid before anything is saved." I also read its required `card_number`, `exp`, `cvv`, optional `name`, `delay` (integer, no description), `orderId` (integer) and responses (`200 "Default Response"` only). There is no `security` entry.
- same file § `POST /api/checkout`: "Create an order from the current cart". It has six required fields, only a 200 response and no `security` entry.
- same file § `GET /api/orders/{id}`: "Get an order with its items and payment". It has an integer `id` and no `security` entry, while the adjacent `GET /api/orders` has `"security":[{"bearerAuth":[]}]`.
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/test-catalog/index.md` § Legend, IDs, Baseline map, OPEN QUESTIONS: "Deferred (not counted) … the store families (TC-SUI, TC-SAPI, TC-SDB)." I read the whole file (see Not done).
- `/Users/ngannguyen/Documents/testing/codemify/qa-framework/vault/sources/test-catalog/database.md` § IDs and Cases (TC-SDB rows): "Out of scope: TC-DB-010 to 014 and TC-SDB-010 to 014 (they change data)".
- Grep of `/Users/ngannguyen/Documents/testing/codemify/qa-framework/tests` for `TC-S(API|DB|UI)|checkout|/pay`: no matches.
- Jira: not read. The seed is a snapshot dated 2026-09-16 (imported 2026-10-19), not checked against live Jira.

Context only, not a listed source: rule 30 (`.claude/rules/30-db-postgres.md`, DB3 approved columns) and rule 20 (D3–D6) were already loaded in my context. I cite them only for how verification can be done, never for expected results.

## 2. Focus

There is no written acceptance criterion. The input sets this focus, taken from the seed and not chosen by the person: "Automate mock-payment matrix + idempotency (approved/declined/error)". The description reads "TC-SAPI-050..057. Luhn + test-card outcomes, idempotent pay, stock decrement on approved." Subtask SCRUM-162 (TC-SAPI-070) is also in scope.

My instructions say to stop when no acceptance criterion is named. I went ahead because the input names a specific focus, but this design is provisional until the person confirms the focus (OQ-1).

## 3. Risks

- An approved payment leaves the order unpaid, or a declined or error payment marks it paid. Money and status disagree.
- Stock is decremented on a declined, error or invalid payment, or decremented twice on a repeat pay. Stock drifts on a shared database.
- A retry, a double click or a concurrent pay creates a second payment row. The database does not prevent this, because `payments.order_id` has no unique key.
- A card that is not a test card is processed or saved instead of rejected, or the full card number or CVV is echoed or stored.
- Pay has no authentication and order IDs are sequential integers. Anyone could pay, or decline-and-fail, someone else's order.
- The tests themselves consume shared stock permanently and cannot clean up. This could sell out a variant and break the `soldout.others` fixed fact (TC-SDB-002).

## 4. Techniques

- States and transitions: each card outcome moves the order between `pending`, `paid` and `failed`, or leaves it unchanged. This is the core of the matrix.
- Input groups: the three documented test cards, "any other card" (Luhn-valid or not) and malformed input behave as distinct classes.
- Validation: card format, expiry and CVV must be rejected with 422 before anything is saved.
- Boundary values, limited: only the expiry and CVV edges named in the seed. Exact edges are not stated, so they become open questions.
- Idempotency: the second pay of a paid order must not create a payment or move stock.
- Data integrity: the order status, payment row and variant stock must agree after each outcome.
- Authorization: the seed pins "no authentication or ownership", which is a security decision to confirm.
- Async behaviour: `?delay` on pay, asserting the lower bound only (rule 40 A6).

## 5. Conditions

Every condition needs a pending order created through checkout (SCRUM-36, outside this focus). That is a dev-only write: `runIfEnv`, `test.step` plus `envGuard`, and approval under G4. The "Expected" column quotes the sources. Anything they do not state is in OPEN QUESTIONS.

| Label or ID | Status | Condition | Technique | Expected (source) | Catalog | Implemented test | Last result |
|---|---|---|---|---|---|---|---|
| C-1 | New | Pay a pending order with 4242 4242 4242 4242, valid exp and cvv | States; data integrity | 200 (contract description); "order paid; payment approved; stock decremented; cart -> ordered" (seed SCRUM-88). DB allows `orders.status` `paid`, `payments.status` `approved`, `carts.status` `ordered` (db-map). Decrement amount: OQ-6 | none (TC-SAPI not in catalog) | not found | none |
| C-2 | New | Pay a pending order with 4000 0000 0000 0002 | States; data integrity | 402 (contract); code `payment_declined`, "order failed; stock unchanged" (seed SCRUM-89). Payment row: OQ-7 | none | not found | none |
| C-3 | New | Pay a pending order with 4000 0000 0000 0119 | States; data integrity | 502 (contract); code `gateway_error`, "order stays pending" (seed SCRUM-90). Stock and payment row: OQ-7 | none | not found | none |
| C-4 | New | Pay with a card number outside the three test cards: (a) Luhn-valid, (b) Luhn-invalid | Input groups; validation | 422 `card_invalid` "before anything is saved" (contract); "no payment row written; order stays pending" (seed SCRUM-91). Choice of a safe number: OQ-9 | none | not found | none |
| C-5 | New | Pay with (a) a bad card format, (b) a past expiry, (c) a short CVV, each with the other fields valid | Validation; boundary (edges in OQ-10) | 422 `card_invalid` "with messages" (seed SCRUM-92). Message shape not documented (OQ-4). Order stays pending and nothing is saved: contract "rejected … before anything is saved" applies to other card numbers; for exp/cvv it is not stated (OQ-10) | none | not found | none |
| C-6 | New | After C-1, pay the same order again with 4242 | Idempotency; data integrity | 200, "existing payment, no double stock decrement" (seed SCRUM-93). This means one approved payment for the order and stock lowered once in total. How "existing" is identified in the response: OQ-4 | none | not found | none |
| C-7 | New | Pay an order ID that does not exist | Validation | 404 (seed SCRUM-94 only; the contract documents only 200, rule 40 A9). Choosing an ID guaranteed absent on a shared DB: OQ-12 | none | not found | none |
| C-8 | New | Pay with `?delay=<n>` | Async behaviour | Response takes at least n ms (seed SCRUM-95 "respected"; rule 40 A6 lower bound only). The cap half cannot be asserted: pay's `delay` has no description and no cap value (OQ-11) | none | not found | none |
| C-9 | New | Pay a pending order as a guest (no Authorization header, no cookie) | Authorization | Accepted per seed SCRUM-162 "requires no authentication or ownership"; consistent with no `security` on pay in the contract. The ownership half (another user's order) needs a second account (catalog Q8). Whether this is intended or a defect: OQ-8 (rule 40 A5) | none | not found | none |

Verification channel for C-1 to C-7: `GET /api/orders/{id}` ("order with its items and payment", contract), with a shape that is not documented (OQ-4). Stock and cart status need another channel (OQ-5).

Covered: none. No catalog ID has the same meaning. TC-SDB-001/002/003 are seed-state checks, not pay behaviour. Gap: none, because no catalog ID exists for these behaviours, and TC-SDB-010..014 are named out of scope in database.md but not defined.

## 6. OPEN QUESTIONS

- OQ-1: There is no written acceptance criterion, and the person did not choose the focus (input). The person must confirm the focus before this design is reviewed or saved.
- OQ-2: The seed (2026-09-16) has not been checked against live Jira, so its `updated` date is unknown. The seed text may be out of date compared with the contract read on 2026-12-22. The two agree on 402/502/422. Only the seed gives the codes `payment_declined` and `gateway_error` and the 404. (Seed jira-seed.md lines 92–99, 166; contract pay description.)
- OQ-3: The seed description says "TC-SAPI-050..057", but subtask SCRUM-162 defines TC-SAPI-070 under the same parent. This is the same pattern as catalog conflict C2 (index.md § IDs). Seed TC numbers are not catalog IDs (index.md line 69).
- OQ-4: The pay and order response shapes are not documented (contract: `200 "Default Response"` only; catalog Q2 and Q10 apply by analogy). Open points: the error body fields, the form of "with messages" (SCRUM-92), and how a test proves the payment is the "existing" one in C-6 (same payment id? `mock_ref`?).
- OQ-5: How are stock and cart status verified? No products or cart endpoint is among the listed sources. Rule 30 DB3 approves `product_variants.stock` only inside the DB9 scripts, and `carts.status` not at all. Checking these needs either an API source or a rule 30 change with approval (DB6).
- OQ-6: Is stock lowered by the ordered `qty` per variant, or by 1? The seed says only "stock decremented". Also: what happens at pay time if stock fell below `qty` after checkout? `stock` has a check of ≥ 0 (db-map), but the API behaviour is not stated.
- OQ-7: Is a `payments` row written for a declined (402) or error (502) outcome? The db-map allows `declined` and `error` statuses, but the seed does not say. Is stock unchanged on 502? The seed states that only for 402.
- OQ-8 (security): Is "pay requires no authentication or ownership" (SCRUM-162) intended behaviour, or a recorded weakness? Order IDs are sequential integers (db-map), so a guest could mark any pending order `failed` with the decline card. `GET /api/orders/{id}` also has no `security` in the contract, while `GET /api/orders` does. Under rule 40 A5, this must not become a pass just because it is observed.
- OQ-9 (safety): C-4(a) needs a Luhn-valid number that is not a test card. The contract says "Never enter a real card". Which number may tests use that cannot belong to a real card? Who approves it?
- OQ-10: What are the exact validation edges? The exp format (only the example "12/30"), whether the current month is valid, CVV lengths (only "short CVV"; is 4 digits valid?), whether a card number without spaces is accepted, and the status for a missing required field. None of these is stated.
- OQ-11: The cap value for `?delay` on pay is not documented, and pay's `delay` has no "capped" description (unlike the blog endpoints). This is the same as catalog Q4. Should delay be tested on a path that saves nothing (C-4), to avoid consuming stock? Whether delay applies before validation is unknown.
- OQ-12: Idempotency beyond the seed has no stated expectation. What happens when a paid order is paid again with the decline or error card? Can a `failed` order be paid? Can a pending order be retried after a 502? What about two simultaneous pays (the DB has no unique key on `payments.order_id`)?
- OQ-13 (data): No delete or restore endpoint is among the listed sources, so D4/D5 cleanup is impossible. Each approved pay (C-1, C-6) permanently lowers shared stock. Repeated runs could sell out a variant and make the `soldout.others 0 fixed` fact fail as a data mismatch (starting-data; TC-SDB-002). Non-sold-out stock levels are not stated in the starting data. Rule 20 D6: no setup API is approved for app data.
- OQ-14: Pay responses and stored data must never contain the full card number or CVV. `payments` stores only `card_last4` (personal, db-map). No source states this as an expectation, so it is not a condition yet.
- OQ-15 (catalog possibly out of date): database.md marks TC-SDB rows "Gap (script written, not run)", and rule 30 DB9 says "The scripts have not run against the real database". But recent commit messages in the session context (92e8196) say "fence 91/91 and seed 39/39 pass on the shared DB". I did not read the evidence. index.md line 69 also lists TC-SDB as deferred while database.md defines five TC-SDB IDs.
- OQ-16: The catalog Legend defines "Covered" as "a test in this repo maps to the case, with a recorded passing result". Rule 45 T2 defines Covered as "cites an existing catalog ID with the same meaning". The two definitions differ. This does not change this design (nothing is Covered), but it should be settled.
- Kept from the input, still open: paying depends on checkout (SCRUM-36, outside the focus); the "Answer-key ref" `tests/store-checkout/*` does not exist in this repo and was not used; there are no store tests in this repo (confirmed by Grep); store tables are shared and their counts drift.

## 7. Not done

- No live Jira read (not approved). The contract SHA-256 was not verified (no shell).
- More was shown to me than the listed sections; I did not use it:
  - jira-seed.md lines 560–564 (SCRUM-36 subtasks) and 583–599 (SCRUM-38 and SCRUM-27), shown because my read range was too wide;
  - db-map Overview and the `carts`, `cart_items` and `coupons` sections. I used only the `carts.status` allowed values, to note that `ordered` exists;
  - blog `delay` descriptions and `GET /api/orders` from the contract, used only to contrast with the pay endpoint;
  - the whole of index.md, not only the four named sections.
- I did not open `test-design/designs/`, `test-design/records/`, `test-design/inputs/`, evidence files, or anything about SCRUM-29 or SCRUM-33.
