# Test catalog

Canonical test cases for the Blog app: one definition per case ID, the baseline map of required behaviour, and the open questions. Back to the [map](../../_map.md). Rule: [40-api-swagger](../../../.claude/rules/40-api-swagger.md). Saved 2026-12-20 (Week 3 T04), from the plan reviewed that day.

A catalog entry is a definition only. It does not mean a test exists or has run: implementation and results are tracked separately in the [baseline map](#baseline-map).

## Files
- [Blog API cases](blog-api.md): request-level cases (`/api/*`).
- [Blog browser cases](blog-ui.md): browser cases, including the five Week 2 tests.
- [Database cases](database.md): read-only permission and starting-data checks (Week 3 T07).
- [Store cases](store.md): store UI and store API cases for SCRUM-29, 33 and 37 (Week 3 T08B). Not part of the Blog baseline.

## Sources
| Source | Where | Date | Notes |
|---|---|---|---|
| API contract | `/api/docs/json` on `getTarget().baseURL` (dev), OpenAPI 3.0.3, "Codemify QA Sandbox API" 1.0.0 | Read 2026-12-19 17:13:57 UTC (server `Date` header; no `Last-Modified` or ETag) | 31 `/api/*` operations. Only `POST /api/auth/login` documents a 401; every other response is `200 "Default Response"`. Response schemas only for health, version and login; `components.schemas` is empty. Not stored in the repo. |
| SCRUM-15 requirement | [SCRUM-15](../jira/SCRUM-15.md) | Jira read 2026-12-18 20:00 UTC | The only requirement read live from Jira. |
| SCRUM-16, 17, 18 and the TC-UI tasks | [jira-seed/jira-seed.json](../../../jira-seed/jira-seed.json) (readable copy: [jira-seed.md](../../../jira-seed/jira-seed.md)) | Seed snapshot 2026-09-16; imported 2026-10-19 ([week2-baseline](../../../evidence/week2-baseline.md)) | Live Jira text not re-read (Q14). The seed's "Automated: tests/blog/…" notes describe the course's reference implementation, not this repo; they are never used as coverage here. |
| SCRUM-29, 33 and 37 (store) | [jira-seed/jira-seed.json](../../../jira-seed/jira-seed.json); designs and review in the [T08B digest](../../../test-design/records/T08B-digest-2026-12-23.md) | Seed snapshot 2026-09-16; imported 2026-10-19; designed 2026-12-23 | Not read live from Jira (Q21). Contract paths from the local [snapshot of 2026-12-22](../../../test-design/contract/README.md). |
| Database structure | [Database map](../../wiki/01-framework/db-map.md) | Metadata read 2026-12-18 19:04:58 UTC | Structure only; no row values. |
| This repo's tests | `tests/blog/*.smoke.spec.ts`, notes in [vault/tests/blog/](../../tests/blog/home.smoke.md) | Last run 2026-10-26: 5 passed ([task10-note](../../../evidence/task10-note.md)) | |

## Legend
- **Status:** **New**: no earlier ID existed, so one was allocated in this catalog on 2026-12-20. **Covered**: a test in this repo maps to the case, with a recorded passing result. **Gap**: the ID exists in the seed but has no implementation in this repo. **Failing**: a test exists and its latest recorded run failed (added 2026-12-25 for TC-API-070).
- **Blocked by** (cases) and **Access or data blocker** (baseline map): a missing account or missing starting data that stops the case from running even once written. Kept apart from Status and from source conflicts or gaps.
- **Source conflict or gap** (baseline map): sources disagree, or the behaviour is not documented. A gap is answered by a source, not by access.
- **Sample:** a one-off, approved manual request run, recorded in [the live sample](blog-api.md#live-sample-2026-12-19-dev). It is evidence about dev behaviour on that date, not an implementation: a sampled case stays Gap or New until a test exists.
- **CONFLICT:** two sources disagree about the expected result. The expected result is not settled until the linked question is answered. An observed behaviour never becomes the expected result just because it was observed.
- **Roles:** G = guest (no token, no cookie); A = `AUTHOR` from tests/support/users.ts; A2 = a second author; AD = admin. **No credentials exist for A2 or AD (Q8).**
- **Own:** an article that A creates for this test on dev, named `qa-auto-…` and deleted by its ID afterwards (D3–D5, G3).
- **Priority (proposed, Q12):** P1 = security, privacy, or a break that blocks login. P2 = core behaviour. P3 = resilience. The seed marks every case Medium.

## IDs
- Format: `TC-` + uppercase family + `-` + digits, at most one lowercase suffix (`^TC-[A-Z]+-\d+[a-z]?$`). Families used here: TC-API, TC-UI, TC-DB, TC-SDB, TC-SUI and TC-SAPI. No incompatible older IDs were found in the seed (checked 2026-12-20).
- Existing seed IDs are reused with their seed meaning and never renumbered. An ID that appears only in a task's acceptance-criteria range (for example "TC-API-026..032") is reused with the meaning of the bullet it sits in. Where a range holds several IDs, the mapping to individual bullets is inferred from bullet order and is marked in the case (Q7).
- New IDs allocated 2026-12-20, after the highest ID in each family in the seed: TC-API-073 to TC-API-076, TC-UI-063 and TC-UI-064; TC-API-077 on 2026-12-20 (Week 3 T05). TC-DB-032 to TC-DB-038 on 2026-12-20 (Week 3 T07, [database cases](database.md#ids)). TC-SUI-052 and TC-SAPI-074 on 2026-12-24 (Week 3 T08B, [store cases](store.md#ids)), after the seed's highest TC-SUI-051 and TC-SAPI-073. Next free: **TC-API-078**, **TC-UI-065**, **TC-DB-039**, **TC-SDB-023**, **TC-SUI-053**, **TC-SAPI-075**.
- Known ID conflicts in the seed (flagged, not renumbered):
  - **C1.** SCRUM-18's acceptance criteria name "Categories (TC-API-040..043)" and "Comments (TC-API-050..054)", but subtasks SCRUM-143 to SCRUM-146 define TC-API-040 to TC-API-043 as comment cases. This catalog keeps the subtask definitions. TC-API-050 to TC-API-054 are left unused because their meaning is ambiguous (Q7).
  - **C2.** TC-API-070, TC-API-071 and TC-API-072 are defined as subtasks but missing from their parent tasks' `tc` lists.
- Older formats kept as they are: the seed headings ("TC-API-023 — …"), the combined "TC-API-011, 012" row in [SCRUM-15](../jira/SCRUM-15.md) (a requirement note, not a definition), and the ID comments in `tests/blog/article-detail.smoke.spec.ts:9` and `tests/blog/category-filter.smoke.spec.ts:8`. A comment does not link a test to a dashboard (rule 40, A8).

## Baseline map
Required Blog behaviour for Week 3–4. "Implementation" is about this repo only.

| Behaviour | Source / date | Case IDs | Implementation / result | Source conflict or gap | Access or data blocker | Next action |
|---|---|---|---|---|---|---|
| Authentication success and rejection | SCRUM-15 (Jira 2026-12-18); OpenAPI login, /me (2026-12-19) | TC-API-010 to TC-API-015, TC-API-077 | TC-API-010, 012, 013, 014, 015, 077 Covered: passed 2026-12-20 on dev ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)); TC-API-077 shows that missing credentials create no token, cookie or session. TC-API-011 not written (lockout decision) | 401 on /me and the /me shape undocumented (Q10) | — | Week 4 API specs; answer Q13 |
| Session independence: guest, author, admin (API and browser fixtures) | Week 3 T04 baseline (2026-12-20); SCRUM-15 AC3 | TC-API-073, TC-UI-063 | TC-API-073 Covered for guest and author: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)); the guest stays signed out after an author login and logout. Observed, not asserted: the logged-out token still works (Q11). TC-UI-063 Covered for guest and author: "TC-UI-063 guest and author browser sessions stay independent when one author context drops its session" ([`tests/blog/role-sessions.spec.ts`](../../../tests/blog/role-sessions.spec.ts)) passed 2026-12-20 on dev ([evidence](../../../evidence/week3-checks.md#authentication-and-role-sessions-week-3-t06)). Each context's /me identity matched the `AUTHOR` login id and email; the guest stayed 401 and was redirected to `/login`; clearing one author context signed only that context out. Admin parts of both: no test, no run (Q8) | Whether logout should revoke the token (Q11); observed 2026-12-19: it does not | **Missing prerequisite:** a course-designated admin identity (Q8), to be added as `ADMIN` in `tests/support/users.ts`. No other account is borrowed | Get the admin identity from the mentor; then add the admin column to TC-UI-063 (`adminPage`) and TC-API-073 |
| Guest draft visibility | SCRUM-16 AC1–2, SCRUM-141, SCRUM-142 (seed 2026-09-16); TC-UI-021 | TC-API-020, TC-API-021, TC-API-022, TC-API-070, TC-API-071, TC-UI-021 | TC-API-020, 021, 022 Covered: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)). **TC-API-070 FAILS**: a guest received the draft (status 200), product failure under the privacy expectation. TC-API-071 and TC-UI-021 not written | TC-API-070 (Q5), TC-API-071 (Q6) | TC-API-071: second author (Q8) | Resolve Q5 and Q6 before writing assertions |
| Test-owned article create, read, update, delete | SCRUM-17 AC1–2 (seed); OpenAPI POST, GET, PATCH, DELETE | TC-API-026, TC-API-075, TC-API-032 | TC-API-026, 075, 032 Covered: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)); create returned 201 | Create and delete status (Q1) | — | Week 4; answer Q1, Q10 |
| Permissions: owner, other author, guest, admin | SCRUM-17 AC1–2, SCRUM-147, SCRUM-148 (seed); OpenAPI summaries | TC-API-028, TC-API-074, TC-API-029, TC-API-030, TC-API-031, TC-API-060, TC-API-072 | TC-API-028, 074 Covered; TC-API-060 and 072 Covered for guest and author or owner only: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)). TC-API-029, 030, 031 not written | ID mapping inferred (Q7) | TC-API-029, 030, 072: second author; TC-API-031, 060: admin (Q8) | Q7, Q8 |
| Required-field and documented boundary validation | SCRUM-17 AC1, SCRUM-138, SCRUM-146, SCRUM-127 (seed); OpenAPI `required`, page/pageSize limits | TC-API-027, TC-API-043, TC-API-023 | TC-API-023, 027 (required fields only), 043 Covered: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)). TC-API-043 checks the rejections, that nothing is saved, and that the bounds are accepted; errors arrive in `messages: string[]` | Error statuses undocumented (Q2); field minimums (Q3) | — | Q2, Q3 |
| Comment ownership | SCRUM-147, SCRUM-144, SCRUM-143 (seed); DB map `comments` | TC-API-072, TC-API-041, TC-API-040 | TC-API-072 (guest 401, article author 200) and TC-API-041 Covered: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)); the comment cascade on article delete is observed in cleanup. TC-API-040 not written | Create status (Q1) | TC-API-072: second author (Q8); TC-API-040: seeded-comment data (Q9) | Q8, Q9 |
| Filtering and pagination | SCRUM-16 AC3, SCRUM-139, SCRUM-140 (seed); OpenAPI list parameters | TC-API-023, TC-API-024, TC-API-025, TC-API-076; TC-UI-024 | TC-UI-024 Covered (5 passed 2026-10-26). TC-API-023, 024, 025, 076 Covered: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)); TC-API-025 after a test fix (`/api/categories` returns `{categories: [...]}`) | Paging response shape undocumented (Q10) | — | Week 4 |
| Delay | SCRUM-16 AC4, SCRUM-145 (seed); OpenAPI `?delay` "ms, capped" | TC-API-033, TC-API-042 | TC-API-033, 042 Covered for the lower bound: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)) | Cap value undocumented (Q4): cap half cannot be asserted | — | Q4 |
| Privacy of the users payload | SCRUM-151 (seed); DB map `users.password_hash` | TC-API-063 | TC-API-063 Covered for the profile half: passed 2026-12-20 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)) | — | List half: admin (Q8) | Profile half can run first |
| Role-based navigation (browser) | SCRUM-109, SCRUM-110 (seed 2026-09-16) | TC-UI-003, TC-UI-004 | None | — | — | Week 4; verify the `nav-*` test IDs first (P9) |
| Database permissions and starting data (read-only) | Rule 30 DB5 matrix (mentor, 2026-12-19); [starting data](../database/starting-data.md) (course seed files, 2026-12-20); seed 2026-09-16 | TC-DB-001, TC-DB-002, TC-SDB-001, TC-SDB-002, TC-SDB-003, TC-SDB-020, TC-SDB-021, TC-DB-032 to TC-DB-038 | Ran 2026-12-20 with approval: fence 91 PASS (exit 0), seed 39 PASS and 6 drift DIFF (exit 0) ([evidence](../../../evidence/week3-checks.md#permissions-and-starting-data-week-3-t07)); also checked offline by `npm run test:safety` | DB5 readings confirmed by the person 2026-12-21; store-fact mapping approved by the person, not the mentor (Q16); the SCRUM-21 fence range is undefined (Q17) | Each run needs approval (DB6) | The mentor's answers (Q16, Q17) |
| Week 2 browser tests | Week 2 tasks | TC-UI-001, TC-UI-024, TC-UI-030, TC-UI-064 | Covered: 5 passed 2026-10-26 | — | — | Titles get IDs only in an approved rename task |

### Planned count
- Week 2 browser tests: 5 (mapped to TC-UI-001 ×2, TC-UI-024, TC-UI-030, TC-UI-064).
- API cases: 34 ([blog-api.md](blog-api.md); TC-API-077 added 2026-12-20, count corrected 2026-12-25).
- New browser cases: 4 (TC-UI-063, TC-UI-003, TC-UI-004, TC-UI-021).
- **Total: 43 application scenarios**, within the 35–50 planning range. Each scenario is counted once; retries, browser projects, fixture requests, safety checks and direct database tests are not counted. **9 of the 43 cannot run at all** until access or data exists: TC-API-029, 030, 031, 060, 071, 072, 073 and TC-UI-063 (Q8), and TC-API-040 (Q9). **3 can run only in part:** TC-API-063 (list half needs admin, Q8), TC-API-033 and TC-API-042 (cap half needs the cap value, Q4). This is a planning range, not a pass quota. Update 2026-12-20: the guest and author parts of TC-API-060, 072 and 073 ran and passed; their admin and other-author parts still cannot run (Q8).

### Deferred (not counted)
- TC-API-061, TC-API-062 and TC-API-064 (seed SCRUM-149, SCRUM-150, SCRUM-152): user profile reads and writes. The writes would change shared seed accounts, and they are outside the required baseline.
- The categories API (SCRUM-18 AC1): ID conflict C1 (Q7).
- TC-UI-002: prod banner; runs only on prod, on explicit request.
- The other TC-UI cases, TC-DB cases (optional direct database tests) and the store families (TC-SUI, TC-SAPI, TC-SDB). Since 2026-12-24 the store cases for SCRUM-29, 33 and 37 are defined in [store cases](store.md); they stay outside this baseline and are not counted.

## Starting data
| Fact | Student-visible source / date | Baseline? |
|---|---|---|
| The `AUTHOR` account exists | tests/support/users.ts, course-designated in CLAUDE.md | Yes |
| At least one published article and one category exist | Passing browser tests, 2026-10-26 (observed) | Only as "at least one" (P8); not a fixed baseline |
| Table counts at seed time (users 4, categories 4, articles 7 with 6 published and 1 draft, comments 4, and the store tables) | [Starting data](../database/starting-data.md): course seed files `db/seed.sql`, `db/seed-store.sql`, as given in the Task 07 text (2026-12-20) | **Yes, as drift values** for the database checks: a difference is recorded, never a failure. Not an exact count for application tests (P8). |
| Seeded draft "article 7" owned by Leo | Seed TC-DB-001 (reference snapshot 2026-09-16) | **No.** Not in the starting data; not approved as the dev baseline (Q9). Cases use test-owned drafts instead. |
| User count 4 | Database read 2026-12-18 ([rule 30](../../../.claude/rules/30-db-postgres.md), DB8) | **No.** An observation, never an expected value; the expected value comes from the starting data. |
| Admin and second-author accounts | None. CLAUDE.md allows only `AUTHOR`. | **Missing (Q8).** Adding one needs a course source and approval, and changes to tests/support/users.ts (SHARED) and CLAUDE.md (CRITICAL). |
| Seeded commenters | None | **Missing (Q9).** Blocks TC-API-040. |

## OPEN QUESTIONS
| # | Question | Affects |
|---|---|---|
| Q1 | Create returns 201 (seed SCRUM-17, SCRUM-144) or 200 (OpenAPI)? Delete returns 200 or 204? | TC-API-026, 032, 041, 075 |
| Q2 | The OpenAPI documents no 400, 403, 404 or 422 (only the login 401). Which source is the contract for error statuses and bodies? Observed 2026-12-19 (not an expectation): `pageSize=51` → 400 `{statusCode, code: "FST_ERR_VALIDATION", error, message}`; `/me` without a token → 401 `{error: "unauthorized", message}`. | TC-API-023, 025, 027, 029–032, 043, 060, 072, 074 |
| Q3 | Field minimums (article title ≥ 4, body ≥ 20; comment name ≥ 2, body 3..1000, email format) come only from UI requirements, the seed and OpenAPI example text. Do they apply to the API? | TC-API-027, 043 |
| Q4 | What is the `?delay` cap value? | TC-API-033, 042 |
| Q5 | Guest reading a draft by id: is the disclosure a defect, and what status is expected (for example 404)? | TC-API-070 |
| Q6 | Should an author see other authors' drafts? Seed SCRUM-142 pins "sees every author's drafts"; SCRUM-16 AC2 says "works for the owner". | TC-API-071 |
| Q7 | Confirm the inferred mapping of TC-API-011, 012, 014 and TC-API-026 to 032 to acceptance criteria, conflict C1, and the IDs for the categories API. | Those cases |
| Q8 | Is there a course-designated admin account and a second author account? | TC-API-029, 030, 031, 060, 063 (list), 071, 072, 073; TC-UI-063 |
| Q9 | Is the seed's reference data (draft "article 7", seeded commenters) approved as the dev baseline? | TC-API-040 |
| Q10 | Response shapes of /me, the list's paging data and the "wrapped" create response. Observed 2026-12-19 (not confirmed): /me returns `{user: {…}}`; the list returns `{items, page, pageSize, total, totalPages}`. Create not sampled. | TC-API-013, 026, 076 |
| Q11 | Does `POST /api/auth/logout` revoke the bearer token, or only clear the cookie? Observed 2026-12-19: logout cleared the cookie, and `/me` with the same token still returned 200. Whether that is intended is open. | TC-API-073, TC-UI-063 |
| Q12 | Approve the proposed P1–P3 priorities (the seed marks all Medium)? | All |
| Q13 | SCRUM-15 open questions 1–6 ([SCRUM-15](../jira/SCRUM-15.md#open-questions)) carry over. Observed 2026-12-19 for question 4: the cookie is named `qa_session` (recorded, not asserted; TC-API-015 checks attributes). | TC-API-010–015 |
| Q14 | Re-read SCRUM-16, 17 and 18 from Jira (read-only, with approval) to confirm the seed text? | Seed-sourced cases |
| Q15 | TC-UI-064 was allocated to the existing categories test, which no seed ID matched. Confirm. | TC-UI-064 |
| Q16 | **Partly answered 2026-12-21:** the person approved a mapping ([starting data](../database/starting-data.md#how-a-fact-finds-its-row)), including the readings that the sold-out list is complete and that unexpired coupons are usable. Still open for the mentor: confirm that mapping, and the seed files' version or date. Original question: store facts in the starting data: is a product named by `slug`, `sku` or `name`; is "sold out" `stock = 0` (hoodie XL: the variant labelled `XL`; water bottle: every variant); is "expired" `expires_at` before now; and what are each coupon's `kind`, `value`, `min_subtotal_cents` and `active`? Is a changed fixed fact a failure or a recorded difference? What version or date are the seed files? | TC-SDB-002 |
| Q17 | Which twelve checks does SCRUM-21's "verify-student-fence.sh 12/12 (TC-DB-020..028)" mean? | TC-DB-032 to TC-DB-038, TC-SDB-020, TC-SDB-021 |
| Q18 | SCRUM-29 ([design](../../../test-design/designs/SCRUM-29-variants-stock-2026-12-23.md), Q-A1 to Q-A15): no acceptance criterion, and the focus was not chosen by the person; how the UI formats `price_cents`; what the detail page does for a sold-out variant or product (the API side is given by seed TC-SAPI-023 and 024, SCRUM-34); what "cart reflects the item" means; which add path the UI uses (the API add is seed TC-SAPI-021, SCRUM-34: combined, decision 2026-12-24); products without an image or inactive; TC-SUI-011 and 013 are named in the seed range but never defined; whether adding to the cart lowers stock, and how cart rows are cleaned up on shared dev. | TC-SUI-010, 012, 052 |
| Q19 | SCRUM-33 ([design](../../../test-design/designs/SCRUM-33-listing-2026-12-23.md), OQ-1 to OQ-16): `pageSize=51` clamped (seed) or rejected (contract `maximum: 50`); can tests assert `total=8` when product counts drift; response body and error statuses (extends Q2, Q10); how to observe "active only"; the category of each seeded product; `name` collation, `newest` ordering and the default sort; whether price bounds are inclusive; what "in stock" means for a partly sold-out product; empty search, case, page past the end, invalid sort; the delay (TC-SAPI-008) and detail cases (009, 010) were not designed. | TC-SAPI-001 to 007, 074 |
| Q20 | SCRUM-37 ([design](../../../test-design/designs/SCRUM-37-payment-matrix-2026-12-23.md), OQ-1 to OQ-16): focus not chosen by the person; pay and order response shapes; how to verify stock and cart status (no approved channel); decrement by quantity or by 1; whether a payment row is written on decline or error; **security: pay and `GET /api/orders/{id}` need no login while `GET /api/orders` does**; an approved safe non-test card number; exact validation edges; the delay cap (Q4); repeat pay with another card, retry after an error, concurrent pays; every approved pay uses up shared stock with no cleanup; card number and CVV must never be stored or echoed (not yet a stated expectation); paying needs an order from checkout (SCRUM-36, not designed). | TC-SAPI-050 to 057, 070 |
| Q21 | Across SCRUM-29, 33 and 37: the seed text was not read live from Jira (as Q14); the TC-SDB rows in [database cases](database.md) lagged the T07 evidence (corrected 2026-12-25); the legend's "Covered" (a test with a passing result) differs from rule 45 T2 (an existing catalog ID with the same meaning); designers receive the rules as loaded at session start; rule 45 T7's ⚠️ line was out of date (corrected 2026-12-25). | Store cases; TC-SDB rows; rule 45 |

## Format check
A one-off local check, not a permanent tool. Rerun it after editing this catalog and record the result here.

```bash
node -e '
const fs=require("fs"),dir="vault/sources/test-catalog/";
const seed=JSON.stringify(require("./jira-seed/jira-seed.json"));
const ok=/^TC-[A-Z]+-\d+[a-z]?$/, seen={}, errs=[];
for (const f of ["blog-api.md","blog-ui.md","database.md","store.md"]) for (const l of fs.readFileSync(dir+f,"utf8").split("\n")) {
  const m=l.match(/^\|\s*([^|]*?)\s*\|/); if(!m||!/TC-/.test(m[1])) continue;
  const id=m[1].replace(/^\*\*(.*)\*\*$/,"$1");
  if(!ok.test(id)) errs.push(f+": bad first cell "+m[1]);
  (seen[id]=seen[id]||[]).push(f);
}
for (const [id,fs_] of Object.entries(seen)) if(fs_.length>1) errs.push("defined twice: "+id);
const idx=fs.readFileSync(dir+"index.md","utf8").replace(/^const illus.*$/m,"");
for (const id of new Set(idx.match(/TC-(API|UI|DB|SDB|SUI|SAPI)-\d+/g))) if(!seen[id] && !/^TC-(API-0(5[0-4]|6[124]|78)|UI-0(02|65)|DB-0(2[0-8]|39)|SDB-023|SUI-0(11|13|51|53)|SAPI-0(0[89]|10|2[134]|73|75))$/.test(id)) errs.push("index references undefined "+id);
const illus=new RegExp("TC-API-1"+"23|\\bN[1-6]\\b"); // split so this line does not match itself
for (const f of ["index.md","blog-api.md","blog-ui.md","database.md","store.md"]) if(illus.test(fs.readFileSync(dir+f,"utf8").replace(/^const illus.*$/m,""))) errs.push(f+": illustrative ID or temporary label present");
console.log(Object.keys(seen).length+" definitions; "+(errs.length?errs.join("\n"):"0 problems"));'
```

The exceptions in the index check are the IDs this file names without defining: TC-API-050 to 054 (C1), TC-DB-020 to 028 (quoted in Q17), the deferred TC-API-061, 062, 064 and TC-UI-002, the next free IDs TC-API-078, TC-UI-065, TC-DB-039, TC-SDB-023, TC-SUI-053 and TC-SAPI-075, the seed's highest TC-SUI-051 and TC-SAPI-073, and the store seed IDs named in Q18 and Q19 but not designed (TC-SUI-011, 013; TC-SAPI-008 to 010, 021, 023, 024).

Latest result (2026-12-24, Week 3 T08B, after adding [store cases](store.md) and extending the check to `store.md` and the TC-SUI and TC-SAPI families): `76 definitions; 0 problems`. Of the 20 store definitions, the 18 reused IDs exist in the seed and the 2 new ones (TC-SUI-052, TC-SAPI-074) do not; no temporary A/B/C label is present. `npm run vault:validate`: 0 errors, 0 warnings.

Previous result (2026-12-20, Week 3 T07, after adding [database cases](database.md) and extending the check to them and to the TC-DB and TC-SDB families): `56 definitions; 0 problems`. Of the 14 database definitions, the 7 reused IDs exist in the seed and the 7 new ones (TC-DB-032 to 038) do not.

Earlier result (2026-12-19 18:10 UTC, 2026-12-20 local, after adding the live sample and completing the baseline map): `41 definitions; 0 problems` (33 TC-API, 8 TC-UI). Every definition appears in a baseline-map row. First run 17:47 UTC: same result. A separate check found that each reused ID exists in the seed and none of the six new IDs does. On a scratch copy with an added backticked row and the illustrative ID, the check reported both. `npm run vault:validate`: 0 errors, 0 warnings.
