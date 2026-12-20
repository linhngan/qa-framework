# Week 3 checks

Only the API section exists so far. Other Week 3 checks are recorded in their own notes and rules (for example DB8 in `.claude/rules/30-db-postgres.md`).

## API checks (Week 3 T05)

**Status: all written tests ran on dev; the baseline is NOT complete.**
- Of the 34 Blog API cases in the catalog, 28 have a test. In the latest run of each, 27 passed and 1 failed: TC-API-070, a product failure.
- 6 cases have no test (gap).
- 4 passed cases cover only some roles.
- The TC-API-070 failure, the gaps and the open source decisions below are unresolved.

Sources: [catalog index](../vault/sources/test-catalog/index.md) (baseline map, Q1–Q15) and [Blog API cases](../vault/sources/test-catalog/blog-api.md). Tests: `tests/blog/api/`. Helpers: [tests/support/api.ts](../tests/support/api.ts).

### Target and commands
- Target: dev, `https://dev.ai-orchestration-courses.com`, from `getTarget()` through `tests/support/env.ts`. `APP_ENV=dev`, `BASE_URL` unset. No prod request, no reset of shared data.
- Identities: guest (a request context with no cookies and no headers) and `AUTHOR` (imported from `tests/support/users.ts`; a token-only context). No admin or second author exists (Q8).
- Approval: test-owned `qa-auto-` article and comment writes on dev under rule D6 were approved by Ngan Nguyen on 2026-12-20, for Batches 2 and 3. The D6 rule text itself is unchanged.
- Logs stay outside the repo and are not copied here. No token, cookie value or password was printed.
- Every live run used `--retries=0`.
- Between the first and second runs of Batches 2 and 3, two test assumptions were corrected from captured evidence, and one failure message was improved. See [Failures and corrections](#failures-and-corrections). No assertion was removed or lowered.

| When (UTC) | Command | Scope | Native result |
|---|---|---|---|
| 2026-12-20, before the runs | `npm run test:safety` | Isolated checks, no network | 293 tests, 293 pass, 0 fail, 0 skipped |
| 2026-12-20, before the runs | `npm run typecheck`, `npm run lint`, `npm run format:check` | Local | exit 0 each |
| 2026-12-20, before the runs | `npm run test:list` | Discovery | 32 tests in 11 files (27 API, 5 Week 2 browser) |
| 2026-12-20 06:39:47 | Local teardown check, see [Cleanup proof](#cleanup-proof) | 1 test-owned draft | 2 discovered: 1 failed (the controlled failure), 1 passed |
| 2026-12-20 06:41:31 | Batch 1: `npx cross-env APP_ENV=dev playwright test tests/blog/api/auth.spec.ts tests/blog/api/sessions.spec.ts tests/blog/api/users.spec.ts tests/blog/api/articles-list.spec.ts --grep "Auth API\|API sessions\|Users API\|Article list API, reads" --reporter=list,json --retries=0` | Reads and logins | 10 discovered, 10 passed, 0 failed, 0 skipped, 0 flaky; exit 0 |
| 2026-12-20 06:59:00 | Batch 2: `npx cross-env APP_ENV=dev playwright test tests/blog/api/articles-list.spec.ts tests/blog/api/articles-write.spec.ts tests/blog/api/drafts.spec.ts --grep "Article list API, owned records\|Article write API\|Draft visibility API" --reporter=list,json --retries=0` | Test-owned articles | 13 discovered, 11 passed, 2 failed, 0 skipped, 0 flaky; exit 1 |
| 2026-12-20 06:59:39 | Batch 3: `npx cross-env APP_ENV=dev playwright test tests/blog/api/comments.spec.ts --reporter=list,json --retries=0` | Comments on test-owned articles | 4 discovered, 3 passed, 1 failed, 0 skipped, 0 flaky; exit 1 |
| 2026-12-20, after Batch 3 | Local read-only leftover check, see [Cleanup proof](#cleanup-proof) | Read only | 1 passed |
| 2026-12-20 07:05:15 | Local diagnostic (approved): guest `GET /api/categories` and `GET /api/articles?category=<slug>` (with and without `search`); one guest comment with a 1-character name on a test-owned article (id 1568, deleted afterwards) | Evidence capture | See [Failures and corrections](#failures-and-corrections) |
| 2026-12-20 07:06:41 | Batch 2 again (same command) | Test-owned articles | 13 discovered, 12 passed, 1 failed, 0 skipped, 0 flaky; exit 1 |
| 2026-12-20 07:06:52 | Batch 3 again (same command) | Comments on test-owned articles | 4 discovered, 4 passed, 0 failed, 0 skipped, 0 flaky; exit 0 |
| 2026-12-20 07:32:56 | Gap checks: `npx cross-env APP_ENV=dev playwright test tests/blog/api/auth.spec.ts tests/blog/api/sessions.spec.ts tests/blog/api/comments.spec.ts --grep "TC-API-077\|TC-API-073\|Comments API" --reporter=list,json --retries=0` | New TC-API-077; extended TC-API-073 and TC-API-043; cascade check in the comments `afterEach` | 6 discovered, 6 passed, 0 failed, 0 skipped, 0 flaky; exit 0 |

The `\|` in the commands is escaped for this table; the real `--grep` values use plain `|`.

### Cleanup proof
- **Batch 1 created no records.** Its tests call only login and GET requests, so there was nothing to delete. All batches left `AUTHOR` login sessions; logout does not revoke tokens (Q11), so they expire on their own.
- **Batches 2 and 3, per test.** Each test registers what it creates right away, and `afterEach` then:
  - deletes those ids, inside `test.step` and `envGuard`;
  - reads each id back and asserts that none is left (`toEqual([])`).

  Across all write tests in every run, including the failed ones, no cleanup error was raised: each failed test has exactly one error, from its test body. Comments went only on each test's own article.
- **The comment cascade is observed, not assumed (gap-check run, 07:32 UTC).** The comments `afterEach` records every comment its test posted, deletes the owned article by id, and then asserts that none of those comments can still be read from the deleted article. It passed for all 4 comment tests.
- **Independent read-only check after Batch 3** (local, outside the repo): `AUTHOR` searched for `qa-auto-` drafts and published articles and found none of its own created after 06:59:00 UTC. **Weak evidence:** the search returned 0 items in total, so it may not match that prefix. The per-test 404 checks above remain the main proof.
- **Deliberate-failure teardown check (2026-12-20 06:39:47 UTC, dev, `AUTHOR`).**
  - The check lived outside the repo, so normal discovery and `npm test` never find it: `/private/tmp/claude-501/s/784981835096/scratchpad/teardown-check/teardown.local.ts`, with its own config. It uses the real `OwnedRecords`, `envGuard` and `runIfEnv`. That folder is temporary, and the outcome is recorded here.
  - The repo copy `tests/blog/api/zz-disposable-teardown.spec.ts` and its generated note were deleted before the run and were never committed.

  | Step | Observed |
  |---|---|
  | Create | one `qa-auto-teardown-…` draft, id 1552, status 201 |
  | Controlled failure | the only error in the log: `CONTROLLED FAILURE: this assertion fails on purpose` |
  | Teardown after the failure | registered `[1552]`, deleted `[1552 → 200]`, left `[]` |
  | Independent check (new worker, new login) | GET 1552 → 404; draft search for the title → 0 items (passed) |

  The failure was the intended one, not a suite failure: setup, teardown, login and cleanup raised no error. Cleanup deletes only registered ids, never by search or prefix (D5).
- **Isolated checks with dummy contexts and no network** ([safety/api-helpers.test.ts](../safety/api-helpers.test.ts), [fixture](../safety/fixtures/api/api-helpers.fixture.ts)), part of the 293 passes:
  - on dev, cleanup deletes only the registered ids;
  - on prod, `envGuard` blocks cleanup before any request;
  - `APP_ENV=staging` and a non-canonical `BASE_URL` both stop the helpers from loading.

### Failures and corrections
| Case | Observed (2026-12-20, dev) | Classification and action |
|---|---|---|
| TC-API-070 guest cannot read a draft article by id | Both runs: a guest GET of the test's own draft succeeded. The second run recorded **status 200** ("a guest must not receive a draft (got status 200)"). The body check was not reached. | **Product failure under the privacy expectation, kept failing.** It matches the disclosure the seed records ("readable by id without auth… arguably a defect"). The catalog CONFLICT (Q5) stays open: is the disclosure a defect, and what status is expected? Not marked as an expected failure: rule A5 forbids asserting a defect as a pass. Action: only the failure message now includes the status code. |
| TC-API-025 category filter takes a slug and returns only that category | First run failed with "expected a list response shaped {items: [...]} (catalog Q10)". The diagnostic showed `GET /api/categories` returns **`{categories: [...]}`** (4 categories; fields `id, name, slug, description, created_at`). The filtered article list returns the normal `{items, page, pageSize, total, totalPages}`. The test therefore failed on its first line, before it created any article. An earlier version of this note said the filtered list had the wrong shape; that was wrong. | **Test assumption, corrected.** `categoriesOf` in `tests/support/api.ts` now reads `{categories: [...]}` and throws on any other shape. Second run: passed. The categories response shape is undocumented (Q10). |
| TC-API-043 comment validation rejects… | First run: 422 and `error: "validation_error"` matched, but there was no `message` string. The diagnostic body: `{"error":"validation_error","messages":["Name must be at least 2 characters."]}`. | **Test assumption, corrected.** The test now asserts that `messages` contains a non-empty string for each rule. The status and `error` checks are unchanged. Second run: passed, all 4 rules. The exact message texts are not asserted, because only one is known; the error body is undocumented (Q2). |

### Coverage map: required Blog API behaviour → source → case → test → result
Result values: **Passed** or **Failed** (one run, 2026-12-20, dev, batch named); **Gap** (no test, with the named blocker).
Titles are shown without the case ID, which every title starts with. The test file is in `tests/blog/api/`.

| Behaviour (baseline row) | Source | Case ID | Test title / file | Result or blocker |
|---|---|---|---|---|
| Authentication success and rejection | SCRUM-15 AC1 | TC-API-010 | author login returns a token and a complete user without password_hash · `auth.spec.ts:21` | Passed (Batch 1) |
| | SCRUM-15 AC2 | TC-API-011 | — | **Gap:** not written; one wrong-password login on the shared `AUTHOR` account needs a lockout decision |
| | SCRUM-15 AC2 | TC-API-012 | login with an unknown email is refused with 401 and no token · `auth.spec.ts:38` | Passed (Batch 1) |
| | SCRUM-15 AC3 | TC-API-013 | /me returns the user who owns the token · `auth.spec.ts:50` | Passed (Batch 1); /me shape observed, not documented (Q10) |
| | SCRUM-15 AC2 | TC-API-014 | /me without a token is refused with 401 · `auth.spec.ts:65` | Passed (Batch 1) |
| | SCRUM-15 AC4 | TC-API-015 | login cookie is HttpOnly, SameSite=Lax and Secure on https · `auth.spec.ts:70` | Passed (Batch 1) |
| | SCRUM-15 AC2; OpenAPI `required` | TC-API-077 | login with a missing email or password is refused without a token or a session · `auth.spec.ts:82` | Passed (gap checks): a 4xx each time, no token, no `Set-Cookie`, /me still 401. Exact status undocumented (Q2) |
| Session independence | Week 3 T04 baseline; SCRUM-15 AC3 | TC-API-073 | guest and author API sessions stay independent, including after an author logs out · `sessions.spec.ts:26` | Passed (gap checks) for guest and author: the guest stays signed out after an author login and logout. Observation, not asserted: the logged-out context's token still returned 200 on /me (Q11). **Admin part: gap (Q8)**. TC-UI-063 is a Week 4 browser case |
| Guest draft visibility | SCRUM-16 AC1 | TC-API-020 | guest article list holds only published articles · `articles-list.spec.ts:36` | Passed (Batch 1) |
| | SCRUM-16 AC1 | TC-API-021 | guest asking for drafts still gets only published articles · `drafts.spec.ts:60` | Passed (Batch 2) |
| | SCRUM-16 AC2 | TC-API-022 | author lists their own drafts · `drafts.spec.ts:68` | Passed (Batch 2) |
| | SCRUM-141; SCRUM-16 AC1 | TC-API-070 | guest cannot read a draft article by id · `drafts.spec.ts:74` | **Failed (Batch 2, both runs): product failure.** A guest received the draft with status 200; see [Failures and corrections](#failures-and-corrections); Q5 |
| | SCRUM-142; SCRUM-16 AC2 | TC-API-071 | — | **Gap:** second author (Q8); expectation conflict (Q6) |
| Test-owned article create, read, update, delete | SCRUM-17 AC1 | TC-API-026 | author creates a draft article that is readable by id · `articles-write.spec.ts:53` | Passed (Batch 2): create returned 201 as the requirement says, against the documented 200; Q1 still needs a decision |
| | OpenAPI PATCH "author owns" | TC-API-075 | author updates their own article and the new title is returned · `articles-write.spec.ts:107` | Passed (Batch 2) |
| | SCRUM-17 AC2 | TC-API-032 | deleted article returns 404 · `articles-write.spec.ts:128` | Passed (Batch 2) |
| Permissions | SCRUM-17 AC1 | TC-API-028 | guest cannot create an article and nothing is saved · `articles-write.spec.ts:70` | Passed (Batch 2) |
| | OpenAPI `bearerAuth` | TC-API-074 | guest cannot change or delete an article · `articles-write.spec.ts:83` | Passed (Batch 2) |
| | SCRUM-17 AC2 | TC-API-029 | — | **Gap:** second author (Q8) |
| | SCRUM-17 AC2 | TC-API-030 | — | **Gap:** second author (Q8) |
| | SCRUM-17 AC2 | TC-API-031 | — | **Gap:** admin (Q8) |
| | SCRUM-148 | TC-API-060 | user list refuses a guest with 401 and an author with 403 · `users.spec.ts:24` | Passed (Batch 1) for guest and author. **Admin 200 part: gap (Q8)** |
| Comment ownership (also under Permissions) | SCRUM-147; OpenAPI DELETE "article author or admin" | TC-API-072 | comment deletion is refused for a guest and allowed for the article author · `comments.spec.ts:129` | Passed (Batch 3), guided case: guest delete 401, article author delete 200, then the comment is gone from the list. **Other-author 403 and admin parts: gap (Q8)** |
| | SCRUM-144 | TC-API-041 | guest posts a comment without logging in and it appears in the list · `comments.spec.ts:81` | Passed (Batch 3): 201 as the requirement says; Q1 still needs a decision |
| | SCRUM-143 | TC-API-040 | — | **Gap:** no approved seeded-comment data (Q9) |
| Required-field and boundary validation | SCRUM-17 AC1 | TC-API-027 | create rejects a missing title or a missing body and saves nothing · `articles-write.spec.ts:145` | Passed (Batch 2) for the required fields. **Minimum lengths: gap (Q3)** |
| | SCRUM-146 | TC-API-043 | comment validation rejects a short name, a short or long body and a malformed email, and accepts the bounds · `comments.spec.ts:94` | Passed (gap checks): 4 rejections (422, `validation_error`, a message), nothing saved, and the bounds accepted (2-character name, 3- and 1000-character bodies, 201 each). Exact texts not asserted (Q2); bounds from the seed (Q3) |
| | SCRUM-138 | TC-API-023 | out-of-range pagination is rejected with 400 and pageSize 50 is accepted · `articles-list.spec.ts:44` | Passed (Batch 1) |
| Filtering and pagination | SCRUM-139 | TC-API-024 | search matches a term in the body regardless of case · `articles-list.spec.ts:79` | Passed (Batch 2) |
| | SCRUM-140 | TC-API-025 | category filter takes a slug and returns only that category · `articles-list.spec.ts:102` | Passed (Batch 2, second run) after a test-assumption fix (the categories shape); see [Failures and corrections](#failures-and-corrections); Q10 |
| | SCRUM-16 AC3 | TC-API-076 | pageSize limits the items and pages do not overlap · `articles-list.spec.ts:129` | Passed (Batch 2) |
| Delay | SCRUM-16 AC4 | TC-API-033 | articles delay parameter adds at least the requested time · `articles-list.spec.ts:155` | Passed (Batch 2): lower bound only; cap value unknown (Q4) |
| | SCRUM-145 | TC-API-042 | comments delay parameter adds at least the requested time · `comments.spec.ts:154` | Passed (Batch 3): lower bound only; cap not asserted (Q4) |
| Privacy of the users payload | SCRUM-151 | TC-API-063 | a public user profile never includes password_hash · `users.spec.ts:34` | Passed (Batch 1) for the profile part. **List part: gap, admin (Q8)** |

Totals: 34 cases.

| Group | Count | Cases |
|---|---|---|
| Passed | 27 | 4 of them in part: TC-API-060, 063, 072 and 073 lack their admin or other-author parts. TC-API-027 lacks the minimum lengths. |
| Failed | 1 | TC-API-070 (product failure) |
| No test | 6 | TC-API-011, 029, 030, 031, 040, 071 |

Title-to-catalog check (static, 2026-12-20; kept apart from the run results):
- All 27 titles start with one ID defined exactly once in `blog-api.md`, and no ID is used twice. 0 mismatches.
- The 5 Week 2 browser tests keep their titles without IDs; renaming them needs a separate approved task.

### Rubric check (2026-12-20)
What each required behaviour needs, against what the tests establish after the gap checks:

| Behaviour | Established by | Still missing | Verdict |
|---|---|---|---|
| Authentication | TC-API-010, 013 (the expected user); TC-API-012, 077 (refused, no token, no cookie, /me still 401); TC-API-014 | A wrong password (TC-API-011, lockout decision) | Largely met |
| Draft visibility | TC-API-020, 021, 022; TC-API-070 asserts privacy and **fails** (guest gets the draft, status 200), and the Q5 conflict stays visible | TC-API-071 (Q6, Q8) | Approach met; **product fails** |
| Owned article CRUD | TC-API-026, 075, 032 on unique owned articles; cleanup by confirmed id, also after a failure | Q1 decision | Largely met |
| Permissions | Guest create, update, delete and comment delete refused, with data unchanged (TC-API-028, 074, 072); author refused the user list (TC-API-060) | All other-author and admin operations (Q8) | **Not met** (guest side only) |
| Validation | TC-API-023 (boundary accepted); TC-API-027 (nothing saved); TC-API-043 (rejections, nothing saved, bounds accepted) | Article minimums (Q3); exact error statuses (Q2) | Partly met |
| Comments | TC-API-041, 072 on owned articles; cleanup on failure; cascade observed | Other-author part of TC-API-072 (Q8) | Largely met |
| Query behaviour | TC-API-024, 025, 076, 023; TC-API-033 and 042 return the same response under delay | Cap value (Q4) | Met except the cap |
| Independent sessions | TC-API-073: guest stays signed out after an author's login and logout | Admin (Q8); whether logout should end the token (Q11; observed: it does not) | Partly met |

### Open issues
1. **TC-API-070 product failure:** decide whether to report it as a defect (a Jira write, needing separate approval), and answer Q5 (the expected status).
2. **Blocked by identities or data:**
   - TC-API-029, 030, 031, 071, plus the admin and other-author parts of TC-API-060, 063, 072 and 073: Q8;
   - TC-API-040: Q9;
   - TC-API-011: lockout decision.
3. **`npm test` now runs write specs without a prompt** (G4 gap in `.claude/settings.json`). Run API batches by explicit file and grep only.
4. **Not yet updated:** the D6 rule text (the approval is recorded here only), and the catalog statuses and baseline map in `vault/sources/test-catalog/`. Each needs its own approved edit.
5. **Open questions:** Q1–Q7, Q10, Q11 and Q13 remain open.

## Authentication and role sessions (Week 3 T06)

**Status: one verified run (6 browser tests on dev, all passed); the role baseline is NOT complete.** The admin part of session independence has no test and no run, because no course admin identity exists (Q8). That is a blocker, not a pass.

### What was built
- Fixtures: [tests/support/fixtures.ts](../tests/support/fixtures.ts).
  - `authState`: one API login per worker, started only when a test asks for it.
  - `authedPage`: a fresh browser context per test, built from that login and closed afterwards.
  - `adminState` and `adminPage`: the same for an admin. They stop with "No course identity for an admin (catalog Q8)" before any request.
  - Anonymous tests keep the plain `page`. Nothing is set globally: no `storageState` and no global setup in `playwright.config.ts`.
- Token location: the comment at [tests/support/fixtures.ts:45](../tests/support/fixtures.ts) says the session lives only in the worker's memory, as the cookies the server set. It is never written to disk or printed, and the token from the login response is not kept. Checked on 2026-12-20: no code writes login state to a file, and no `.auth` or `*storageState*` file exists.
- `checkSessionCookies` ([fixtures.ts:23](../tests/support/fixtures.ts)): the login cookies must belong to the resolved target host, be HttpOnly, and be Secure exactly when the target is https. Errors name the cookie, never its value.
- Target: the fixtures use `baseURL` from `tests/support/env.ts`, which calls `getTarget()` in `env/target.ts`, the same resolver as `playwright.config.ts`, `runIfEnv` and `envGuard`. No second resolver.
- Spec: [tests/blog/role-sessions.spec.ts](../tests/blog/role-sessions.spec.ts) (TC-UI-063). It imports `test` from the fixtures module; the spec-note tool (`scripts/vault-sync.mjs`) now accepts that one module.

### Target and commands
- Target: dev, `https://dev.ai-orchestration-courses.com`, from `getTarget()`. `APP_ENV=dev`, `BASE_URL` unset. No prod request.
- Identities: guest (the plain `page`, no cookies) and `AUTHOR` (imported from `tests/support/users.ts`). No admin.

| When (UTC) | Command | Scope | Native result |
|---|---|---|---|
| 2026-12-20 | `npm run typecheck` | Local | exit 0 |
| 2026-12-20 | `npm run test:safety` | Isolated checks, no network | 300 tests, 300 pass, 0 fail, 0 skipped (adds 3 spec-note tool checks and 4 fixture checks) |
| 2026-12-20 | `node node_modules/@playwright/test/cli.js test --config <safety fixture config> --reporter=json` with each bad target, for the auth fixtures and the T05 API helpers; `… test --list` with the real config | Bad targets, no network | `APP_ENV=staging`, `BASE_URL=https://example.invalid` (dev) and the dev URL on prod: exit 1 and **0 tests executed** each, with the matching `TargetConfigError` message. Control run on dev: 7 passed, plus the admin check that fails on purpose (Q8) |
| 2026-12-20 15:42:59 | `npx cross-env APP_ENV=dev playwright test tests/blog/home.smoke.spec.ts tests/blog/article-detail.smoke.spec.ts tests/blog/category-filter.smoke.spec.ts tests/blog/categories.smoke.spec.ts tests/blog/role-sessions.spec.ts --reporter=list,json --retries=0` | Dev UI scope: guest and author | 6 discovered, 6 passed, 0 failed, 0 skipped, 0 flaky; exit 0 |

The fixture's login requests are setup, not test cases, and are not counted above.

### Independent sessions: TC-UI-063 result
- Test: `Role browser sessions (dev) › TC-UI-063 guest and author browser sessions stay independent when one author context drops its session` ([role-sessions.spec.ts:20](../tests/blog/role-sessions.spec.ts)).
- Actual identities: each context's identity was read with its own cookies (`GET /api/auth/me` through `page.request`). It was compared with the id and email the `AUTHOR` login returned. The values are not copied here.

| Phase | Guest (plain `page`) | Author context 1 (`authedPage`) | Author context 2 (fresh context from the same worker login) | Admin |
|---|---|---|---|---|
| Before | `/me` 401; `/categories` → `/login` | `/me` 200, the `AUTHOR` id and email; category list visible | `/me` 200, the `AUTHOR` id and email | **not run: no identity (Q8)** |
| Change | — | its session cookies cleared (local, no server request) | — | — |
| After | unchanged: `/me` 401; `/categories` → `/login` | signed out: `/me` 401; `/categories` → `/login` | unchanged: `/me` 200, same id and email; list visible | **not run (Q8)** |

- Outcome: **passed for guest and author.** The guest never became signed in, and changing one author context did not change the guest or the other author context.
- Now verified: the browser app accepts the session cookie from an API login. Author context 1 was built only from the worker's API login, was identified correctly and saw the protected page.
- Missing prerequisite: a course-designated admin teaching identity (Q8), issued by the mentor and added as `ADMIN` to `tests/support/users.ts` (D2). Then TC-UI-063 gains the admin column (`adminPage`: `role` admin, its own id, unchanged after the change). No other account is borrowed.

### Other UI results in the same run
- Guest: Blog home (2 tests), Article detail and Category filter all passed. TC-UI-001, 024 and 030 stay Covered.
- Author: TC-UI-064, the categories test, passed. It still signs in through the login page on the plain `page`, not through `authedPage`. It was not changed, because it is an older test outside T06; moving it needs approval.

### Cleanup
- Every browser context was closed, by the fixture, by the test's `finally`, and by Playwright. `test-results/` is empty, because traces are kept only on failure. No login-state file was written.
- No app data was created, changed or deleted. The run made 2 logins (one browser login in TC-UI-064, one API login for TC-UI-063's worker). Logout does not revoke sessions (Q11), so they expire on their own.

### Open issues (authentication)
1. **Admin part of independent sessions** (TC-UI-063, and TC-API-073 on the API side): blocked by Q8.
2. **Q11:** whether logout should end the token. Observed 2026-12-20 (API): a logged-out context's token still returned 200.
3. **TC-UI-064** still signs in through the login page instead of the fixture (not changed).
4. **Not committed:** the spec-note tool change is CRITICAL and needs its own commit (G8), before the T06 commit.
