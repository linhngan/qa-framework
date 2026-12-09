# Blog API test catalog

Canonical Blog cases for Week 3 T04 and Week 4, with a baseline map. Back to the [map](../../_map.md). Format and title rules: [API contract rule](../../../.claude/rules/40-api-swagger.md) (A5, A6).

**A catalog entry is a definition only.** It does not mean a test exists or has run. Implementation and results are tracked in the [baseline map](#baseline-map).

## Sources
| Source | Where | Date | Notes |
|---|---|---|---|
| OpenAPI 3.0.3, "Codemify QA Sandbox API" 1.0.0 | `/api/docs/json` on `getTarget().baseURL` (dev) | fetched 2026-12-09 14:23:38 UTC; 16,335 bytes; sha256 starts `8f2ef69556332227` | Documents only 200 responses (login also 401) and few response shapes. Its login example holds the teaching password; never copy it. |
| Jira requirements | [SCRUM-15 note](../jira/SCRUM-15.md), [access note](../jira/task03-access.md); [SCRUM-6](https://linhngan.atlassian.net/browse/SCRUM-6), [SCRUM-15](https://linhngan.atlassian.net/browse/SCRUM-15), [SCRUM-16](https://linhngan.atlassian.net/browse/SCRUM-16), [SCRUM-17](https://linhngan.atlassian.net/browse/SCRUM-17), [SCRUM-18](https://linhngan.atlassian.net/browse/SCRUM-18) | SCRUM-6/15 read in Jira 2026-11-30; SCRUM-16/17/18 from the seed only | |
| Imported case catalog | [jira-seed.md](../../../jira-seed/jira-seed.md) (`jira-seed/jira-seed.json`) | snapshot 2026-09-16; import reported 2026-10-19 | Existing TC IDs and definitions. Its "Automated: tests/…" paths point to the instructor's implementation, not this repo. |
| Database map | [db-map](../../wiki/01-framework/db-map.md) | read 2026-11-15 18:42 UTC | Structure only. That dev uses this database is UNVERIFIED. |
| Existing tests | `tests/blog/*.smoke.spec.ts` | last `npm test` 5 passed on 2026-10-26 (evidence/task10-note.md); not re-run since | |

## Case IDs
- **Reused:** existing seed IDs keep their meaning. Defined by a seed subtask: TC-API-023, 024, 025, 040, 041, 042, 043, 060, 063, 070, 071, 072; TC-UI-021, 024, 030. Referenced only in acceptance criteria with a stated meaning: TC-API-010..015, 020..022, 026..033.
- **Allocated on 2026-12-09:** TC-API-073..079 and TC-UI-063, as the next unused numbers in each family.
- **Format limitations and conflicts (left unchanged, not renumbered):**
  - TC-API-026..032: the per-ID mapping is inferred from the order of the SCRUM-17 criteria, not stated. Affected entries say "mapping unconfirmed".
  - SCRUM-18 criteria call TC-API-040..043 "Categories", but the seed subtasks define 040..043 as comment cases. This catalog follows the subtask definitions.
  - TC-API-050..054 are named for comments in SCRUM-18 criteria, duplicate 040..043 and 072, and have no definition. Not used.
  - No incompatible older ID formats were found.
- **Existing tests:** TC-UI-024 and TC-UI-030 appear only in code comments in their specs, not in test titles, so they do not link a test to its case (rule 40, A6). Titles are not renamed here.

## Cases
Columns: ID and description · requirement · preconditions · action · expected · negative or boundary · priority and risk · status. Status: **New** (defined, not implemented here), **Covered** (implemented here with a recorded result), **Gap** (blocked by a source conflict or missing access; the reason is named). Priorities are proposals; the seed marks every case Medium.

### Authentication
| Case | Requirement | Preconditions | Action | Expected | Negative / boundary | Priority, risk | Status |
|---|---|---|---|---|---|---|---|
| TC-API-010 Login returns a token and a fully populated user | SCRUM-15 | `AUTHOR` imported from tests/support/users.ts | POST `/api/auth/login` | 200; non-empty `token`; `user` has non-empty id, email, display_name, role, created_at | `bio` may be null (contract) | P1; regression of the empty-user bug; every auth case depends on it | New |
| TC-API-011 Wrong password is rejected | SCRUM-15 | `AUTHOR` email | Login with a wrong password | 401 with `error` and `message` | Wrong password only | P1; login bypass | New |
| TC-API-012 Unknown email is rejected without revealing accounts | SCRUM-15 | — | Login with an unknown email | 401 `invalid_credentials`; body identical to TC-API-011 (approved 2026-12-09: enumeration rule in TC-UI-012 and the sample agree) | Compared with 011 | P1; account enumeration | New |
| TC-API-013 /me returns the token's user | SCRUM-15 | Token from login | GET `/api/auth/me` with Bearer | 200; same user id as the login response | — | P1; wrong-user session | New |
| TC-API-014 /me without a token is rejected | SCRUM-15 | — | GET `/api/auth/me` with no token | 401 | No token | P1; unauthenticated access | New |
| TC-API-015 Session cookie has safe flags | SCRUM-15 | — | Login; read `Set-Cookie` | HttpOnly; SameSite=Lax; Secure (both targets are https) | "No Secure under http" cannot be reached on approved targets | P2; regression of the prod cookie bug | New; http branch not testable |

### Guest draft visibility and listing
| Case | Requirement | Preconditions | Action | Expected | Negative / boundary | Priority, risk | Status |
|---|---|---|---|---|---|---|---|
| TC-API-020 Guest list shows only published articles | SCRUM-16, SCRUM-6 | Dev; a test-owned draft | Guest GET `/api/articles` | 200; every item `status: published`; the draft absent | No token | P1; draft disclosure | New |
| TC-API-021 Guest asking for drafts gets only published articles | SCRUM-16 | Dev; a test-owned draft | Guest GET `/api/articles?status=draft` | 200; every item `status: published`; the draft absent | Explicit draft filter, no token | P1; draft disclosure | New; the override is not in the contract: OPEN QUESTION 4 |
| TC-API-022 An author lists their own drafts | SCRUM-16 | Dev; `AUTHOR` owns a test draft | Author GET `/api/articles?status=draft` | 200; the own draft is present | — | P2; authors lose their work | Gap: source conflict with TC-API-071 (OPEN QUESTION 2) |
| TC-API-071 An author sees every author's drafts | SCRUM-16 (seed subtask SCRUM-142) | A draft owned by another author | Author GET `/api/articles?status=draft` | Seed records current behaviour: other authors' drafts are listed. Not an expected pass until decided. | — | P2; cross-author disclosure | Gap: source conflict with TC-API-022; needs a second author |
| TC-API-070 Guest opens a draft by id | SCRUM-16, SCRUM-6 (seed subtask SCRUM-141) | Dev; a test-owned draft | Guest GET `/api/articles/{id}` | Per the requirement: the draft is not returned (status: OPEN QUESTION 4). The seed records that it **is** readable and calls it "arguably a defect"; that observed disclosure is not an expected pass. | Same id, no token | P1; draft disclosure | Gap: source conflict (OPEN QUESTION 2) |
| TC-UI-021 A draft never appears on the public list (browser) | SCRUM-11 (seed subtask SCRUM-117) | Dev; a test-owned draft | Guest opens the blog list | The draft's card is absent | Guest | P1; draft disclosure in the UI | New |

### Filtering, pagination and delay
| Case | Requirement | Preconditions | Action | Expected | Negative / boundary | Priority, risk | Status |
|---|---|---|---|---|---|---|---|
| TC-API-023 Pagination bounds | SCRUM-16 (SCRUM-138); contract `page` ≥ 1, `pageSize` 1..50 | — | GET with `pageSize=50`, then `pageSize=51`, `pageSize=0`, `page=0` | 50 is accepted; 51, 0 and page 0 return 400 `FST_ERR_VALIDATION` (approved 2026-12-09: seed and sample agree; the contract documents only 200) | 0, 1, 50, 51 | P2; unbounded or broken lists | New; contract gap (OPEN QUESTION 9) |
| TC-API-024 Search matches title or body, ignoring case | SCRUM-16 (SCRUM-139) | A test-owned published article with a known word | GET `?search=<lower-case word>` | The article is returned | Lower-case term | P2; search misses content | New; only the seed states "title or body" |
| TC-API-025 Category filter takes a slug | SCRUM-16 (SCRUM-140); contract: `category` is a slug | A category slug from GET `/api/categories` | GET `?category=<slug>` | Every item carries that category | — | P2; wrong filtering | New |
| TC-API-073 A missing article id returns 404 | SCRUM-16 criteria ("404 on missing id") | An id that does not exist | GET `/api/articles/{id}` | 404 | Non-existent id | P2; error handling | New |
| TC-API-033 Article delay parameter is honoured and capped | SCRUM-16; contract: "artificial delay in ms (capped)" | — | GET `/api/articles?delay=1500`, timed | 200; takes at least about 1500 ms; same response shape as without delay | Cap value is undocumented | P3; resilience of a test-only parameter | New; cap part blocked (OPEN QUESTION 7) |
| TC-API-074 Delay does not change the result | Contract `delay` parameter | — | Same query with and without `delay` | Same ids, order and total | — | P3; slow responses must not alter data | New |
| TC-API-042 Comments delay parameter is honoured and capped | SCRUM-18 (SCRUM-145); contract | An existing article | GET `/api/articles/{id}/comments?delay=1500`, timed | 200; takes at least about 1500 ms | Cap value is undocumented | P3; async comment loading | New; cap part blocked (OPEN QUESTION 7) |

### Article create, read, update, delete and permissions
| Case | Requirement | Preconditions | Action | Expected | Negative / boundary | Priority, risk | Status |
|---|---|---|---|---|---|---|---|
| TC-API-026 Author creates an article | SCRUM-17 | Dev; `AUTHOR` token | POST `/api/articles`; then GET by id | Success (contract 200, seed 201); `status` defaults to `draft`; the read returns the same title and body | Status omitted | P1; core write | New; mapping unconfirmed; OPEN QUESTIONS 4, 5. Sample 2026-12-09: 201 `{ article }` (seed agrees; contract says 200) |
| TC-API-027 Required fields are enforced | SCRUM-17; contract requires `title` and `body` | Dev; `AUTHOR` token | POST without `title`, then without `body` | Rejected; nothing saved | Missing field; length rules (title ≥ 4, body ≥ 20) only in the seed | P2; invalid data | New; mapping unconfirmed; OPEN QUESTION 6 |
| TC-API-028 Create without a token is rejected | SCRUM-17 | — | POST `/api/articles` with no token | 401 | No token | P1; unauthenticated writes | New; mapping unconfirmed |
| TC-API-075 Owner updates their own article | Contract PATCH "author owns, or admin" | Dev; test-owned article | PATCH title; then GET | Success; the new title persists | — | P1; edits lost | New |
| TC-API-029 Another author cannot update the article | SCRUM-17 | Dev; test-owned article; a second author | PATCH as the second author | 403; unchanged | Cross-author | P1; ownership bypass | Gap: no second-author account (OPEN QUESTION 1); mapping unconfirmed |
| TC-API-030 Another author cannot delete the article | SCRUM-17 | Same as 029 | DELETE as the second author | 403; article still exists | Cross-author | P1; ownership bypass | Gap: no second-author account; mapping unconfirmed |
| TC-API-031 Admin can update or delete any article | SCRUM-17 | Dev; test-owned article; an admin | PATCH, then DELETE as admin | Success | Admin override | P2; admin cannot moderate | Gap: no admin account (OPEN QUESTION 1); mapping unconfirmed |
| TC-API-032 A deleted article is gone | SCRUM-17 | Dev; test-owned article | Owner DELETE; then GET | Delete succeeds; GET returns 404 | — | P1; deleted data still served | New; mapping unconfirmed |
| TC-API-076 Guest cannot update or delete an article | Contract security on PATCH and DELETE | Dev; test-owned article | PATCH and DELETE with no token | 401 both; unchanged | No token | P1; unauthenticated writes | New |

### Comments
| Case | Requirement | Preconditions | Action | Expected | Negative / boundary | Priority, risk | Status |
|---|---|---|---|---|---|---|---|
| TC-API-040 Comments list; unknown article is 404 | SCRUM-18 (SCRUM-143) | An article with a test-owned comment | GET `/api/articles/{id}/comments`; then a missing id | The comment is listed; 404 for the missing article | Missing id | P2; comments not shown | New; seeded-thread facts need approval (OPEN QUESTION 3), so use a test-owned comment |
| TC-API-041 Guest posts a comment | SCRUM-18 (SCRUM-144); contract "public" | Dev; test-owned article | POST a comment with no token | Success (contract 200, seed 201); comment listed | No token | P2; core public write | New; OPEN QUESTION 4 |
| TC-API-043 Comment validation | SCRUM-18 (SCRUM-146); contract requires `author_name`, `body` | Dev; test-owned article | POST missing or too-short fields, and a malformed email | Rejected; nothing saved | Name ≥ 2, body 3..1000, email format: seed only | P2; invalid data | New; OPEN QUESTION 6 |
| TC-API-072 Comment delete depends on the article's owner | SCRUM-18 (SCRUM-147); contract "article author or admin" | Dev; test-owned article and comment; a second author | DELETE as guest, second author, article owner | 401, 403, then success | The commenter has no login (`comments` has no user column) | P1; comment ownership | Gap: no second-author account (OPEN QUESTION 1) |
| TC-API-077 Admin deletes a comment on another author's article | Contract "article author or admin" | Dev; test-owned article and comment; an admin | DELETE as admin | Success | Admin override | P2; moderation | Gap: no admin account |

### Users (admin permission and privacy)
| Case | Requirement | Preconditions | Action | Expected | Negative / boundary | Priority, risk | Status |
|---|---|---|---|---|---|---|---|
| TC-API-060 User list is admin-only | SCRUM-18 (SCRUM-148); contract "admin only" | Guest, `AUTHOR`, an admin | GET `/api/users` as each | 401, 403, 200 | Each role | P1; user data exposure | Gap: no admin account |
| TC-API-063 User data never includes the password hash | SCRUM-18 (SCRUM-151) | A known user id | GET `/api/users/{id}`; admin GET `/api/users` | No password field in either | — | P1; credential exposure | New for the profile read; admin-list part is a Gap (no admin) |

### Session independence
| Case | Requirement | Preconditions | Action | Expected | Negative / boundary | Priority, risk | Status |
|---|---|---|---|---|---|---|---|
| TC-API-078 Guest and author API sessions stay separate | Week 3 baseline; SCRUM-15 | Two request contexts in one test | Author logs in; guest calls `/me` and the list | Guest: 401 on `/me`, published-only list | Same test, separate contexts | P1; shared sessions hide permission bugs | New |
| TC-UI-063 Guest and author browser sessions stay separate | Week 3 baseline | Two browser contexts in one test | Author signs in; guest opens `/dashboard` | Author sees the dashboard; guest is sent to `/login` | Same test, separate contexts | P1; shared fixtures leak a login | New |
| TC-API-079 Author logout does not end an admin session | Week 3 baseline | Author and admin contexts | Author logs out; admin calls `/me` | Admin still authenticated | Separate contexts | P2; session cross-talk | Gap: no admin account |

## Baseline map
Implementation, source and access are tracked separately. "—" means no implementation in this repo.

| Case | Behaviour | Source and date | Implementation | Result | Source status | Access | Next action |
|---|---|---|---|---|---|---|---|
| TC-API-010 | Login success | SCRUM-15, 2026-11-30 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-011 | Wrong password 401 | SCRUM-15, 2026-11-30 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-012 | Unknown email 401 | SCRUM-15, 2026-11-30 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-013 | `/me` returns the user | SCRUM-15, 2026-11-30 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-014 | `/me` without token 401 | SCRUM-15, 2026-11-30 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-015 | Cookie flags | SCRUM-15, 2026-11-30 | — | Sample 2026-12-09: match (http branch unverified) | http branch untestable | OK | Plan spec |
| TC-API-020 | Guest list published-only | SCRUM-16, seed 2026-09-16 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-021 | Guest draft filter overridden | SCRUM-16, seed 2026-09-16 | — | Sample 2026-12-09: match (seed; not in contract) | Open question 4 | OK | Plan spec |
| TC-API-022 | Author lists own drafts | SCRUM-16, seed 2026-09-16 | — | — | Conflict with 071 | OK | Decision |
| TC-API-071 | Author sees all drafts | SCRUM-142, seed 2026-09-16 | — | — | Conflict with 022 | Missing second author | Decision, account |
| TC-API-070 | Guest draft by id | SCRUM-141, seed 2026-09-16 | — | Sample 2026-12-09: **defect against the requirement** | Conflict; disclosure observed on dev 2026-12-09 | OK | Decision |
| TC-UI-021 | Draft absent from public list (UI) | SCRUM-117, seed 2026-09-16 | — | — | OK | OK | Plan spec |
| TC-API-023 | Pagination bounds | SCRUM-138; contract 2026-12-09 | — | Sample 2026-12-09: match (seed; 400 not in contract) | Contract gap (open question 9) | OK | Plan spec |
| TC-API-024 | Search title or body | SCRUM-139, seed 2026-09-16 | — | — | Seed only | OK | Plan spec |
| TC-API-025 | Category slug filter | SCRUM-140; contract 2026-12-09 | — | — | OK | OK | Plan spec |
| TC-API-073 | Missing id 404 | SCRUM-16, seed 2026-09-16 | — | Sample 2026-12-09: match (seed; 404 not in contract) | 404 not in contract | OK | Plan spec |
| TC-API-033 | Article delay honoured and capped | SCRUM-16; contract 2026-12-09 | — | Sample 2026-12-09: match (cap unverified) | Cap undocumented | OK | Ask cap; plan spec |
| TC-API-074 | Delay does not change result | Contract 2026-12-09 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-042 | Comments delay | SCRUM-145; contract 2026-12-09 | — | — | Cap undocumented | OK | Ask cap; plan spec |
| TC-API-026 | Create article | SCRUM-17, seed 2026-09-16 | — | Sample 2026-12-09: contract disagreement (201 vs 200) | Mapping unconfirmed; 200 vs 201 | OK | Confirm; plan spec |
| TC-API-027 | Required fields | SCRUM-17; contract 2026-12-09 | — | — | Mapping unconfirmed; lengths seed only | OK | Confirm; plan spec |
| TC-API-028 | Create without token 401 | SCRUM-17, seed 2026-09-16 | — | — | Mapping unconfirmed | OK | Plan spec |
| TC-API-075 | Owner update | Contract 2026-12-09 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-029 | Other author update 403 | SCRUM-17, seed 2026-09-16 | — | — | Mapping unconfirmed | Missing second author | Account |
| TC-API-030 | Other author delete 403 | SCRUM-17, seed 2026-09-16 | — | — | Mapping unconfirmed | Missing second author | Account |
| TC-API-031 | Admin override | SCRUM-17, seed 2026-09-16 | — | — | Mapping unconfirmed | Missing admin | Account |
| TC-API-032 | Deleted article 404 | SCRUM-17, seed 2026-09-16 | — | Sample 2026-12-09: match | Mapping unconfirmed | OK | Plan spec |
| TC-API-076 | Guest update/delete 401 | Contract 2026-12-09 | — | Sample 2026-12-09: match | OK | OK | Plan spec |
| TC-API-040 | Comments list; 404 | SCRUM-143, seed 2026-09-16 | — | — | Starting data unapproved (use test-owned) | OK | Plan spec |
| TC-API-041 | Guest posts comment | SCRUM-144; contract 2026-12-09 | — | — | 200 vs 201 | OK | Plan spec |
| TC-API-043 | Comment validation | SCRUM-146, seed 2026-09-16 | — | — | Lengths seed only | OK | Plan spec |
| TC-API-072 | Comment delete ownership | SCRUM-147; contract 2026-12-09 | — | — | OK | Missing second author | Account |
| TC-API-077 | Admin deletes comment | Contract 2026-12-09 | — | — | OK | Missing admin | Account |
| TC-API-060 | User list admin-only | SCRUM-148; contract 2026-12-09 | — | — | OK | Missing admin | Account |
| TC-API-063 | No password hash in user data | SCRUM-151, seed 2026-09-16 | — | — | OK | Profile read OK; admin list missing admin | Plan spec |
| TC-API-078 | API session independence | Week 3 baseline | — | — | OK | OK | Plan spec |
| TC-UI-063 | Browser session independence | Week 3 baseline | — | — | OK | OK | Plan spec |
| TC-API-079 | Logout does not affect admin | Week 3 baseline | — | — | OK | Missing admin | Account |
| TC-UI-024 | Category filter narrows the list (UI) | SCRUM-120, seed 2026-09-16 | `tests/blog/category-filter.smoke.spec.ts` (ID in a comment only) | 5 passed 2026-10-26 | OK | OK | Add ID to title in a later approved task |
| TC-UI-030 | Article page via slug (UI) | SCRUM-121, seed 2026-09-16 | `tests/blog/article-detail.smoke.spec.ts` (ID in a comment only) | 5 passed 2026-10-26 | OK | OK | Add ID to title in a later approved task |

Existing browser tests without a catalog ID (not mapped, not renamed): `tests/blog/home.smoke.spec.ts` (banner; first article card) and `tests/blog/categories.smoke.spec.ts` (category list). Result: 5 passed 2026-10-26, not re-run since.

### Required Blog behaviours
| Required behaviour | Cases |
|---|---|
| Authentication success and rejection | TC-API-010..015 |
| Guest draft visibility | TC-API-020, 021, 070, TC-UI-021 (022 and 071 for authors) |
| Test-owned article create, read, update, delete | TC-API-026, 032, 075 |
| Owner, other-author, guest and admin permissions | TC-API-028, 029, 030, 031, 060, 075, 076 |
| Required-field and documented boundary validation | TC-API-023, 027, 043 |
| Comment ownership | TC-API-072, 077 (posting: 040, 041) |
| Filtering, pagination and delay | TC-API-023, 024, 025, 033, 042, 073, 074 |
| Guest, author and admin session independence (API and browser) | TC-API-078, 079, TC-UI-063 |

### Count
- Planned new application scenarios: 38 = 36 TC-API (010–015, 020–033, 040–043, 060, 063, 070–079) + 2 TC-UI (021, 063). The reviewed plan said 37; it left TC-UI-021 out of its total.
- With the 5 existing browser tests: 43, within the 35–50 planning range for the end of Week 4. Each scenario is counted once; retries, browser projects, fixture requests, safety checks, practice cases and database checks are not counted.
- Blocked: 10 cases by missing accounts or source conflicts (022, 029, 030, 031, 060, 070, 071, 072, 077, 079), plus the admin part of 063. Without them, 28 new scenarios are runnable, 33 with the existing tests.

## Sample results (2026-12-09)
One-off requests on dev, 14:36:16–14:36:27 UTC, through `getTarget()`; writes via `envGuard`; `AUTHOR` only. Approved sets A (reads) and B (one owned draft). These are samples, not tests: the baseline map's Implementation column is unchanged. Compared with the contract (fetched 2026-12-09, see [Sources](#sources)) and the [seed](../../../jira-seed/jira-seed.md) (snapshot 2026-09-16); requirement links are in the case tables.

| Observed | Against | Cases |
|---|---|---|
| Guest list and guest `?status=draft` return only published; the owned draft is absent | Match (seed); override not in the contract | TC-API-020, 021 |
| pageSize 50 → 200; 51, 0 and page 0 → 400 `FST_ERR_VALIDATION` | Match (seed); 400 not in the contract | TC-API-023 |
| 257 ms vs 1772 ms with delay=1500; same ids, order and total | Match; cap unverified | TC-API-033, 074 |
| 404 `not_found` | Match (seed); 404 not in the contract | TC-API-073 |
| Login 200 with token and full user; `/me` 200 `{ user }` with the same id; no token 401 | Match; `/me` shape not in the contract | TC-API-010, 013, 014 |
| `qa_session`: HttpOnly, Secure, SameSite=Lax | Match; http branch unverified | TC-API-015 |
| Both 401 `invalid_credentials`, identical bodies | Match | TC-API-011, 012 |
| 201 `{ article }`, status `draft` | Contract disagreement (contract 200); matches seed | TC-API-026 |
| Owner PATCH 200; guest PATCH/DELETE 401, unchanged; owner DELETE 200 `{ status, id }`, then 404 | Match | TC-API-075, 076, 032 |
| Guest GET of the owned draft by id: 200 with title and `status: draft` | **Defect against the requirement.** Expected result unchanged (not returned). | TC-API-070 |

Owned record: one draft (`qa-auto-t04-…`, id 1396) created and deleted; read after delete 404.
Not covered: delay cap, 403/admin cases (no accounts), TC-API-022 vs 071, comments, TC-API-028.
Decided 2026-12-09: TC-API-012 expects a body identical to TC-API-011, and TC-API-023 expects 400 for out-of-range values; both follow the seed and agree with this sample.

## Open questions
1. **Accounts:** which second-author and admin accounts may tests use? tests/support/users.ts has only `AUTHOR`; no student-visible source gives others. Do not invent them.
2. **Drafts:** for a guest opening a draft by id (TC-API-070) and authors listing drafts (TC-API-022 vs 071), which is the requirement and which is a defect? Proposed: the requirement wins.
3. **Starting data:** the seed text of TC-DB-001 (snapshot 2026-09-16) states 4 users, 4 categories, 7 articles (6 published, 1 draft). It has no approval as a baseline. Until approved, cases use test-owned data. The observed user count (2026-11-15) is not a baseline.
4. **Status codes:** contract says 200 for create; the seed says 201 (TC-API-026, 041). Error statuses and codes come only from the seed. (TC-API-011 and 012 identical bodies: decided 2026-12-09.)
5. **Response shapes:** SCRUM-6 says create responses are "wrapped"; the contract has no schema for them.
6. **Lengths:** title ≥ 4, body ≥ 20, comment name ≥ 2, comment body 3..1000 come only from the seed and UI cases.
7. **Delay cap:** the value is undocumented.
8. **IDs:** confirm the per-ID meaning inside TC-API-026..032, and what to do with the "categories" range 040..043 and the undefined 050..054.
9. **Pagination:** expected 400 for out-of-range values (decided 2026-12-09 from the seed and the sample). Still open: should the contract document the 400? It lists only 200.
10. **Rule registration:** `.claude/rules/40-api-swagger.md` is not yet listed in CLAUDE.md or G8 (CRITICAL edits, not approved).
