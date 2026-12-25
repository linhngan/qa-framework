# Blog API cases

Request-level cases for `/api/*`. Back to the [catalog](index.md) (sources, legend, baseline map, open questions). Rule: [40-api-swagger](../../../.claude/rules/40-api-swagger.md).

Contract: OpenAPI at `/api/docs/json` on the dev target, read 2026-12-19 17:13:57 UTC. Seed: `jira-seed/jira-seed.json`, snapshot 2026-09-16. Database: [db-map](../../wiki/01-framework/db-map.md), read 2026-12-18. Roles G, A, A2, AD and "Own" are defined in the [legend](index.md#legend). Every write runs on dev only, inside `test.step` and `envGuard`, and cleans up by ID (G1–G3, D3–D5).

No case in this file is implemented (2026-12-20). The [live sample](#live-sample-2026-12-19-dev) at the end is a one-off manual check of dev behaviour, not an implementation.

## Worked example: TC-API-010
How one case goes from requirement to contract and database detail to expected result.

1. **Requirement:** [SCRUM-15](../jira/SCRUM-15.md) AC1 (Jira, 2026-12-18): login returns "token AND fully-populated user object", guarding the empty-user serialization bug.
2. **Contract:** OpenAPI `POST /api/auth/login` (2026-12-19): body requires `email` and `password`; 200 returns `{token: string, user: {id: integer, email, display_name, role, bio: null|string, created_at}}`.
3. **Database:** [users](../../wiki/01-framework/db-map.md#users) (2026-12-18): `display_name` NOT NULL; `role` checked as `admin` or `author`; `bio` nullable; `password_hash` secret.
4. **Expected result:** status 200; `token` a non-empty string; `user.id` an integer; `email`, `display_name` and `created_at` non-empty strings; `role` in {admin, author}; `bio` null or a string (an empty `bio` is not a failure); no `password_hash` key.

So "fully populated" means every field the database requires is filled, while `bio` may be null. This answers SCRUM-15 open question 1 pending confirmation (Q13). The OpenAPI login example contains the course account's credentials; tests import `AUTHOR` instead (D2) and never copy them.

## Authentication
Source: [SCRUM-15](../jira/SCRUM-15.md) AC1–AC4; OpenAPI `POST /api/auth/login`, `GET /api/auth/me`.

| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-API-010 | Author login returns a token and a complete user | SCRUM-15 AC1 | A | POST /api/auth/login | See the worked example | Empty user object | P1 | Regression of a known bug; every role case needs login | Covered | — | |
| TC-API-011 | Login with a wrong password is refused | SCRUM-15 AC2 | A's email | POST login, wrong password | 401 with `{error, message}` strings; no token | Body identical to TC-API-012? (Q13) | P1 | Authentication bypass | Gap | — | Bullet mapping inferred from order (Q7) |
| TC-API-012 | Login with an unknown email is refused without revealing the account | SCRUM-15 AC2 | An unregistered `qa-auto-…` address | POST login | 401; no token; the body does not reveal whether the account exists | Compared with TC-API-011 | P1 | Account enumeration | Covered | — | Bullet mapping inferred (Q7) |
| TC-API-013 | /me returns the user who owns the token | SCRUM-15 AC3 | A's token | GET /api/auth/me with Bearer | 200; `id` and `email` equal the login user's | /me response shape undocumented (Q10) | P1 | Wrong identity | Covered | — | |
| TC-API-014 | /me without a token is refused | SCRUM-15 AC2 | G | GET /api/auth/me | 401 | Invalid or expired token (Q13) | P1 | Unauthenticated access | Covered | — | Bullet mapping inferred (Q7) |
| TC-API-015 | The login cookie is HttpOnly, SameSite=Lax and Secure on https | SCRUM-15 AC4 | A | POST login; read `Set-Cookie` | HttpOnly; SameSite=Lax; Secure | The http branch cannot be reached on approved targets; cookie name undocumented (Q13) | P1 | Regression of the prod login bug | Covered | — | OpenAPI documents only "httpOnly session cookie" |
| TC-API-077 | Login with a missing email or password is refused without a session | SCRUM-15 AC2; OpenAPI login `required: email, password` (2026-12-19) | G; an unregistered `qa-auto-…` address | POST login without `password`; POST login without `email`; then GET /me in the same context | A client error (4xx) each time; no token; no `Set-Cookie`; /me still 401 | Exact status undocumented (Q2) | P1 | A session from incomplete credentials | Covered | — | Allocated 2026-12-20 (Week 3 T05, rubric review). Unknown address only, so the shared `AUTHOR` account is never at risk of a lockout |
| TC-API-073 | Guest, author and admin API sessions stay independent | Week 3 T04 baseline (2026-12-20); SCRUM-15 AC3 | Three separate request contexts: G, A, AD | Log in A and AD each in its own context; GET /me in all three; log out a second A context, then GET /me as G | A → author's id; AD → `role` admin; G → 401; the guest context holds no cookie after the others log in, and stays signed out after an author logs out | Logout in one context and the others (Q11) | P1 | A shared session gives the wrong permissions | Covered | Admin account (Q8) | Logout does not revoke the token (observed 2026-12-19, Q11), so the case must not rely on logout to separate sessions |

## Listing and drafts
Source: SCRUM-16 AC1–AC2, SCRUM-141, SCRUM-142 (seed); OpenAPI `GET /api/articles` (`status` enum draft, published) and `GET /api/articles/{id}`; db-map `articles.status` defaults to `draft`.

| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-API-020 | Guest article list holds only published articles | SCRUM-16 AC1 | G | GET /api/articles | 200; every item has `status` published | — | P1 | Draft leak | Covered | — | |
| TC-API-021 | A guest asking for drafts still gets only published articles | SCRUM-16 AC1 | G; Own draft | GET /api/articles?status=draft | 200; no item has `status` draft; Own draft absent | — | P1 | Draft-leak regression | Covered | — | |
| TC-API-022 | Author lists their own drafts | SCRUM-16 AC2 | A; Own draft | GET ?status=draft with A's token | 200; Own draft present | — | P2 | Authors cannot find their work | Covered | — | |
| TC-API-070 | A guest cannot read a draft by id | SCRUM-141 (seed); SCRUM-16 AC1; TC-UI-021 "privacy rule" | G; Own draft | GET /api/articles/{id} | **CONFLICT (Q5).** Expected under the privacy rule: refused, exact status open. The seed (2026-09-16) says the draft is "fully readable by anyone who knows the id… arguably a defect" and pins that behaviour. An observed disclosure is reported as a defect, never asserted as a pass. | — | P1 | Disclosure of unpublished content | Failing | — | Seed title kept as the source wording: "A draft article is readable by id without auth (list hides it, detail does not)". This catalog records the expected behaviour, not the observed one. Test `tests/blog/api/drafts.spec.ts` exists and FAILS (2026-12-20, dev): a guest received the draft with status 200 ([evidence](../../../evidence/week3-checks.md#api-checks-week-3-t05)). |
| TC-API-071 | Scope of an author's draft listing | SCRUM-142 (seed); SCRUM-16 AC2 | A; a draft owned by another author | GET ?status=draft with A's token | **CONFLICT (Q6).** Unresolved: the seed pins "sees every author's drafts, not just their own"; AC2 says draft listing "works for the owner". | — | P2 | Cross-author disclosure | Gap | Second author (Q8) | Seed title kept: "An authenticated author sees every author's drafts, not just their own" |

## Filtering, pagination and delay
Source: SCRUM-16 AC3–AC4, SCRUM-138 to SCRUM-140, SCRUM-145 (seed); OpenAPI `GET /api/articles` (`page` min 1 default 1; `pageSize` 1..50 default 6; `search`; `category` slug; `delay` "ms, capped") and `GET /api/articles/{id}/comments` (`delay`).

| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-API-023 | Out-of-range pagination is rejected; the upper bound is accepted | SCRUM-138 (seed); OpenAPI page, pageSize | G | GET with `page=0`, `pageSize=0`, `pageSize=51`, `pageSize=50` | Out of range → 400 (seed); `pageSize=50` → 200 | Boundaries 0/1 and 50/51. OpenAPI documents the limits but no 400 (Q2). | P2 | A silent clamp hides bad input | Covered | — | |
| TC-API-024 | Search matches title or body, ignoring case | SCRUM-139 (seed); OpenAPI `search` | A; Own published article with a unique term in its body | GET ?search=<the term in lower case> | Own article present; every item contains the term in title or body | A term with no match returns an empty list | P2 | Search misses content | Covered | — | |
| TC-API-025 | The category filter takes a slug | SCRUM-140 (seed); OpenAPI `category` (slug) | G; at least one category in use | GET ?category=<slug> | Every item carries that category | Name or id instead of slug (Q2) | P2 | Wrong filter results | Covered | — | |
| TC-API-076 | pageSize limits the items and pages do not overlap | SCRUM-16 AC3 (seed); OpenAPI page, pageSize | G; at least two published articles | GET `page=1&pageSize=1`, then `page=2&pageSize=1` | At most one item each; the two ids differ | Paging metadata shape undocumented (Q10) | P2 | Items duplicated or lost between pages | Covered | — | |
| TC-API-033 | The articles `?delay` parameter is honoured | SCRUM-16 AC4 (seed); OpenAPI `delay` on GET /api/articles | G | GET ?delay=500, and the same request without delay three times | 200; same items as without delay (a difference caused by other dev activity is inconclusive, not a failure); elapsed time ≥ 500 ms and at least about 500 ms above the fastest request without delay (lower bound only; no tight upper limit; no `waitForTimeout`) | **"Capped" cannot be asserted: the cap value is undocumented (Q4).** | P3 | Slow-path and async tests depend on it | Covered | Cap value (Q4), for the cap half only | Guided practice. AC4 says "respected and capped". |
| TC-API-042 | The comments `?delay` parameter is honoured and capped | SCRUM-145 (seed); OpenAPI `delay` on GET comments | G; an existing article | GET /api/articles/{id}/comments?delay=500, and the same request without delay three times | Same as TC-API-033, for the comment list | Cap value undocumented (Q4) | P3 | The async comment widget depends on it | Covered | Cap value (Q4), for the cap half only | Guided practice: the additional, non-duplicate delay case (different endpoint) |

## Article create, update, delete and permissions
Source: SCRUM-17 AC1–AC2 (seed); OpenAPI `POST /api/articles` (requires `title`, `body`; `status` default draft), `PATCH` and `DELETE /api/articles/{id}` ("author owns, or admin"), all `bearerAuth`; db-map `articles.author_id` (cascade).

| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-API-026 | Author creates an article | SCRUM-17 AC1 | A | POST /api/articles with a `qa-auto-…` title and a body | **201 (seed) or 200 (OpenAPI): Q1.** "Wrapped" response (shape Q10); `status` draft by default; readable by id | Cleanup by id | P1 | Core write path | Covered | — | Bullet mapping inferred (Q7) |
| TC-API-027 | Create rejects a missing or too-short title or body | SCRUM-17 AC1 "validation messages exact"; OpenAPI `required` | A | POST without title; without body; with a title and a body below the minimum | Error status with a specific message for each field (status Q2); nothing created | Minimums title ≥ 4, body ≥ 20 appear only in UI requirement SCRUM-127 and the OpenAPI example text (Q3) | P2 | Bad data saved | Covered | — | Bullet mapping inferred (Q7) |
| TC-API-028 | A guest cannot create an article | SCRUM-17 AC1 "401 unauthenticated" | G | POST /api/articles without a token | 401; nothing created | — | P1 | Unauthenticated write | Covered | — | Bullet mapping inferred (Q7) |
| TC-API-074 | A guest cannot change or delete an article | OpenAPI `bearerAuth` on PATCH and DELETE (2026-12-19) | G; Own | PATCH, then DELETE, without a token | 401 each; the article is unchanged | — | P1 | Unauthenticated write | Covered | — | |
| TC-API-075 | Author updates their own article | OpenAPI PATCH "author owns" (2026-12-19) | A; Own | PATCH the title | 200; GET returns the new title | — | P2 | Lost edits | Covered | — | |
| TC-API-029 | Another author cannot change the article | SCRUM-17 AC2 "403 cross-author PATCH" | A2; Own | PATCH as A2 | 403; the article is unchanged | — | P1 | Ownership bypass | Gap | Second author (Q8) | Bullet mapping inferred (Q7) |
| TC-API-030 | Another author cannot delete the article | SCRUM-17 AC2 "403 cross-author DELETE" | A2; Own | DELETE as A2 | 403; still readable | — | P1 | Data loss | Gap | Second author (Q8) | Bullet mapping inferred (Q7) |
| TC-API-031 | Admin may change and delete another author's article | SCRUM-17 AC2 "admin override allowed" | AD; Own | PATCH, then DELETE, as AD | Success each | — | P2 | Moderation broken | Gap | Admin account (Q8) | Bullet mapping inferred (Q7) |
| TC-API-032 | A deleted article returns 404 | SCRUM-17 AC2 "delete→404" | A; Own | DELETE as A, then GET by id | DELETE succeeds (200 or 204, Q1; a 204 needs no body); GET → 404 | — | P2 | Deleted records still served | Covered | — | Bullet mapping inferred (Q7) |

## Comments
Source: SCRUM-143, SCRUM-144, SCRUM-146, SCRUM-147 (seed); OpenAPI `GET`/`POST /api/articles/{id}/comments` (POST public; requires `author_name`, `body`) and `DELETE /api/comments/{id}` ("article author or admin"); db-map `comments` (no user column; cascade from articles).

| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-API-040 | The comment list returns the seeded thread; an unknown article returns 404 | SCRUM-143 (seed) | G; seeded comments | GET comments for a seeded article and for an unknown id | 200 with the seeded commenters present (not an exact count); 404 for the unknown article | — | P2 | Comments not shown | Gap | Seeded-comment data has no student-visible source (Q9) | Conflict C1: SCRUM-18 AC names TC-API-040..043 as categories; the subtask definition (comments) is kept |
| TC-API-041 | A guest posts a comment without logging in | SCRUM-144 (seed); OpenAPI POST "(public)" | G; Own published article | POST `author_name`, `body` | 201 (seed) or 200 (OpenAPI), Q1; the comment appears in the list | Cleanup: deleting Own cascades to its comments (db-map) | P2 | Comments broken | Covered | — | C1 |
| TC-API-043 | Comment validation rejects short name, short or long body, malformed email | SCRUM-146 (seed); OpenAPI `required` | G; Own | POST with a 1-character name; a 2-character body; a 1001-character body; a malformed email | 422 `validation_error` with the specific message each time (seed); nothing saved; the bounds themselves (a 2-character name, 3- and 1000-character bodies) are accepted with 201 (Q1) | Bounds from the seed only: name ≥ 2, body 3..1000, email format when given (Q3) | P2 | Bad data or abuse | Covered | — | C1 |
| TC-API-072 | Comment deletion is decided by the article's author, not the commenter | SCRUM-147 (seed); OpenAPI DELETE "article author or admin"; db-map `comments` has no user column | Own article with a guest comment; G, A2, A | DELETE the comment as G, as A2, then as A | 401, 403, 200 | — | P1 | Moderation bypass | Covered | Second author (Q8) | |

## Users
Source: SCRUM-148, SCRUM-151 (seed); OpenAPI `GET /api/users` ("admin only"), `GET /api/users/{id}` (public profile); db-map `users.password_hash` (secret).

| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-API-060 | The user list is admin-only | SCRUM-148 (seed); OpenAPI "admin only" | G, A, AD | GET /api/users as each | 401, 403, 200, with the error codes (unauthorized, forbidden) | — | P1 | Personal data exposed | Covered | Admin account (Q8) | |
| TC-API-063 | User responses never include `password_hash` | SCRUM-151 (seed); db-map `users.password_hash` | G for a profile; AD for the list | GET /api/users/{A's id}; GET /api/users | No `password_hash` key in any user object | — | P1 | Secret leak | Covered | Admin account (Q8), for the list half only | The profile half can run without admin |

## Live sample 2026-12-19 (dev)
One approved manual run of 12 requests (S1–S12), starting 2026-12-19 18:00:47 UTC (2026-12-20 01:00 local), from a throwaway script outside the repo. Target from `getTarget()` with `APP_ENV=dev`; identities: guest and `AUTHOR` (imported, never printed). Reads, plus one login and one logout. No records were created, so nothing needed deleting. Logout cleared the session cookie, but the token itself was not revoked (S12); it was held only in the script's memory. Expectations above are unchanged by these results.

| Request | Case | Observed | Verdict |
|---|---|---|---|
| S1 GET /api/health | — | 200 `{status: "ok", env: "dev", time}` | Matches the contract |
| S2 POST /api/auth/login as `AUTHOR` | TC-API-010 | 200 `{token, user}`; non-empty JWT-like token; user `{id, email, display_name, role, bio, created_at}`; integer id; email is `AUTHOR`'s; role `author`; no `password_hash` | Matches. `bio` was not null, so the null case was not sampled. |
| S2, `Set-Cookie` | TC-API-015 | `qa_session`: HttpOnly, Secure, SameSite=Lax, Path, Max-Age | Matches |
| S3 GET /api/auth/me with the token | TC-API-013 | 200 `{user: {…}}`, 11 fields including the address fields; same id; no `password_hash` | Matches; shape undocumented (Q10) |
| S4 GET /api/auth/me without a token | TC-API-014 | 401 `{error: "unauthorized", message: "Authentication required."}` | Matches; 401 undocumented (Q2) |
| S5 POST login with an unknown `qa-auto-sample-…@example.test` address | TC-API-012 | 401 `{error: "invalid_credentials", message: "Email or password is incorrect."}`; no token, no cookie | Matches; comparison with TC-API-011 not sampled |
| S6 GET /api/articles as guest | TC-API-020 | 200 `{items, page, pageSize, total, totalPages}`; every item published | Matches; shape undocumented (Q10) |
| S7 GET /api/articles?status=draft as guest | TC-API-021 | 200; only published items | Matches; the Own-draft part was not sampled |
| S8 `pageSize=50`; S9 `pageSize=51` | TC-API-023 | 200; then 400 `{statusCode: 400, code: "FST_ERR_VALIDATION", error: "Bad Request", message: "querystring/pageSize must be <= 50"}` | Matches the seed; 400 undocumented (Q2) |
| S10 GET /api/articles?delay=500 | TC-API-033 | 200 in 761 ms; same ids as S6; requests without delay took 252–427 ms | Lower bound held. Server-side delay unverified: only one request without delay was compared (+334 ms over S6). Cap not tested (Q4). |
| S11 POST /api/auth/logout | — | 200 `{status: "ok"}`; cookie cleared | Matches the contract |
| S12 GET /api/auth/me with the same token after logout | — | 200, same user | Observation only (Q11) |

Classification: no contract disagreements; contract gaps for the S3 and S6 shapes and the S4 and S9 error responses; no setup problems; unverified: S10's server-side delay and the intent behind S12.
