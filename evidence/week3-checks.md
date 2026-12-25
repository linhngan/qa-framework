# Week 3 checks

Sections: T05 API checks, T06 role sessions, T07 database scripts, T09 optional database tests and the final checks. Other Week 3 records are linked from [Final checks](#final-checks-week-3) (for example DB8 in `.claude/rules/30-db-postgres.md`).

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
4. **Not yet updated:** the D6 rule text (the approval is recorded here only), Each needs its own approved edit. The catalog statuses and baseline map in `vault/sources/test-catalog/` have since been updated (checked 2026-12-25).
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

## Permissions and starting data (Week 3 T07)

Read-only database checks against the shared course database (`codemify_sandbox`), run with the person's approval on 2026-12-20 UTC (2026-12-21 local, UTC+7). Committed in `d67efb2`. Nothing was written, changed or reset.

### What was built
- [`scripts/verify-student-fence.sh`](../scripts/verify-student-fence.sh): the role's rights against the DB5 matrix. Grants-only: catalog and `has_*_privilege` / `pg_has_role`, no operation attempted.
- [`scripts/seed-integrity.sh`](../scripts/seed-integrity.sh): counts, article status, orphaned links and store facts against the [starting data](../vault/sources/database/starting-data.md). Expected values come only from that note's `seed-facts` block (14 `drift` counts, 19 `fixed` facts).
- [`scripts/db-lib.sh`](../scripts/db-lib.sh): connection (option A), read-only session settings, output and exit codes. Rules: [rule 30](../.claude/rules/30-db-postgres.md), DB3 and DB9. Cases: [database cases](../vault/sources/test-catalog/database.md).
- Offline proof: `safety-tests/db-scripts.test.mjs`, 52 tests with a fake `psql`, part of `npm run test:safety` (352 of 352 passed before the commit).

### Target and commands
- Connection: `STUDENT_DATABASE_URL`, read by the script from `.env` (value not shown; the output says only "from .env"). Claude did not open `.env`.
- Session: `default_transaction_read_only=on`, `statement_timeout=30000`, `BEGIN READ ONLY … ROLLBACK`.
- Commands, from the project root: `bash scripts/verify-student-fence.sh` and `bash scripts/seed-integrity.sh`. Bash 3.2.57, `psql` 18.6.

### Results
| Run (UTC) | Script | Exit | PASS | FAIL | DIFF | UNVERIFIED | RECORD |
|---|---|---|---|---|---|---|---|
| 2026-12-20 17:09:00 | fence | 5 | 78 | 0 | 0 | 13 | 8 |
| 2026-12-20 17:09:10 (counted 17:09:15) | seed | 1 | 38 | 1 | 6 | 0 | 8 |
| 2026-12-20 17:17:41 (counted 17:17:47) | seed, after the key rename | **0** | 39 | 0 | 6 | 0 | 8 |
| 2026-12-20 17:26:13 | fence, after the readings were confirmed | **0** | 91 | 0 | 0 | 0 | 8 |

- First fence run: the 13 UNVERIFIED lines were the two DB5 readings, not yet confirmed (schema `public` CREATE, and USAGE on the 12 sequences). The observed values fit both readings. The person confirmed them on 2026-12-21; the rerun judged them and all passed.
- First seed run: the one FAIL was `price.stickers`, `identity-not-found` (0 products matched). It was a mapping defect, not a data mismatch: the word rule does not match a plural against "Sticker". See [Corrections](#corrections-t07).

### Permission matrix (fence, 17:26 UTC, grants-only)
| Matrix item | Case | Expected | Observed |
|---|---|---|---|
| Elevated attributes | TC-DB-033 | SUPERUSER and CREATEROLE false | both false |
| Group | TC-DB-034 | member of `qa_student` | member, rights inherited |
| Ownership | TC-DB-035 | owns 0 tables, 0 schemas, 0 databases | 0, 0, 0 |
| Schema DDL | TC-DB-035 | no CREATE on `public` | false |
| Blog tables (3) | TC-DB-036 | SELECT, INSERT, UPDATE, DELETE; no TRUNCATE | as expected |
| `users` | TC-DB-037 | SELECT, INSERT; no UPDATE, DELETE, TRUNCATE | as expected (INSERT granted, as the issued group allows) |
| Store tables (8) | TC-SDB-020, TC-SDB-021 | SELECT, INSERT, UPDATE, DELETE; no TRUNCATE | as expected |
| Sequences (12) | TC-DB-038 | USAGE | true on all 12 |
| Guided extra check: ALTER or DROP through ownership | TC-DB-032 | false on all 12 tables | false on all 12 |

Recorded, not in the matrix: database `codemify_sandbox`; `current_user` = `session_user`; CREATEDB, REPLICATION, BYPASSRLS false; schema `public` USAGE true; database CREATE false. The role name is not printed. These match the one-off DB8 reads of 2026-12-18.

### Starting data (seed, 17:17:47 UTC)
| Check | Case | Result |
|---|---|---|
| Blog counts: users 4, categories 4, articles 7, comments 4 | TC-DB-001 | PASS |
| Articles: 6 published, 1 draft; other status 0 (recorded) | TC-DB-001 | PASS |
| products 8, product_variants 14 | TC-SDB-001 | PASS |
| coupons | TC-SDB-001 | DIFF: expected 3, observed 4 |
| carts, cart_items, orders, order_items, payments | TC-SDB-001 | DIFF: expected 0 each; observed 6320, 4562, 3219, 3222, 2207 |
| 12 foreign keys: no orphaned rows | TC-DB-002, TC-SDB-003 | PASS, 0 on all 12 |
| 8 prices (tee 2500 … notebook 900) | TC-SDB-002 | PASS, all 8 |
| Hoodie XL stock 0; every bottle variant at 0; no other variant sold out | TC-SDB-002 | PASS |
| SAVE10 percent 10, usable; WELCOME5 fixed 500, minimum 2500, usable; EXPIRED10 expired | TC-SDB-002 | PASS |

Recorded, not in the starting data: SAVE10 minimum 0 and active; WELCOME5 active; EXPIRED10 percent, value 10, minimum 0, active (its expiry date makes it expired).

The 6 DIFF lines are shared-data drift, as the starting data allows: other users' cart and checkout activity since the seed, and one extra coupon. They were recorded with the time and not repaired. The same values appeared in the 17:09 run.

### Corrections (T07)
- `price.stickers` → `price.sticker` (2026-12-21, approved). An approved one-off lookup through the restricted MCP server, `SELECT name FROM public.products WHERE name ~* 'stick' ORDER BY name;`, returned one product, "Sticker Pack Vol. 1". The first attempt failed with a client-side `SSL SYSCALL error: Operation timed out` (as on 2026-12-18); the one retry succeeded. The rename and its reason are recorded in the starting data. The offline fixture was updated to the new word; no assertion was loosened.
- Defects found before any database run, by the offline tests and a fake `psql`: an abort inside a command substitution would not have stopped the script; an awk pattern turned `soldout.others` into a product word. Both were fixed.

### Open issues (T07)
- The store-fact mapping and both DB5 readings were approved by the person, not by the mentor (Q16). The seed files' version or date is unknown.
- TC-DB-020 to 028 (SCRUM-21's "12/12" range) are not defined; new IDs TC-DB-032 to 038 are used instead (Q17).
- Shared data has drifted from the seed (coupons 4; thousands of cart and order rows). Counts are drift values, so this is recorded, not failed.
- Not covered: write probes, DDL, resets and the data-changing cases (TC-DB-010 to 014, TC-SDB-010 to 014, TC-DB-029, TC-SDB-022), which are out of scope.
- `PGPASSWORD` is in the `psql` process environment, readable by the same user's processes (DB9). Nothing lints the `.sh` files.
- One point in time: grants and shared data can change without notice.

## Optional database tests (Week 3 T09)

Status 2026-12-25 16:33 UTC (23:33 local): **not built, nothing executed against a database.** The plan was reviewed; only the dependency step was applied. The write of `tests/support/db.ts` was rejected by the person, so the helper, the facts module, the spec, the offline lifecycle test and the lint override do not exist. Core T05–T07 results above are unchanged.

### What exists
- `pg` 8.23.1 and `@types/pg` 8.23.1, exact dev dependencies (`npm view pg version` → 8.23.1; `npm install --save-dev --save-exact pg@8.23.1 @types/pg@8.23.1`). Committed in `c5b73cb` (`package.json`, `package-lock.json`).
- Not created: `tests/support/db.ts` (`dbQuery`, `dbQueryOne`, `dbCount`, `dbClose`, `dbAvailable`, `requireDb`), `tests/support/seed-facts.ts` (`SEED_FACTS`; no such export existed before), `tests/db/db-integrity.spec.ts`, `safety/db-helper.test.ts`, the `eslint.config.mjs` override for `tests/support/db.ts`.

### Commands actually run
| Command | Result |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run format:check` | exit 0 (after the install) |
| `npm run test:list` | 34 tests in 12 files; none under `tests/db` |
| `npm run test:safety` | 371 tests: 371 pass, 0 fail, 0 skipped |
| `npx cross-env APP_ENV=dev playwright test --list tests/db` | 0 tests in 0 files |
| `npm audit` | 11 findings, all in the existing ESLint and TypeScript toolchain; none in `pg`. Not changed |

### Counts
| Check | Executed | Passed | Failed | Skipped |
|---|---|---|---|---|
| TC-SDB-002 store seed facts | 0 | 0 | 0 | 0 |
| TC-DB-002 blog referential integrity (join) | 0 | 0 | 0 | 0 |
| Draft ownership (every draft has an existing author; ID to be allocated) | 0 | 0 | 0 | 0 |
| Guided invariant (below) | 0 | 0 | 0 | 0 |
| No-access check, empty URL in one child process | 0 | — | — | — |
| Named skips and no secret output | not checked: no output exists | — | — | — |

### Planned commands (not run), zsh
A variable set at the start of a line applies to that one child process only; `.env` and the parent session are unchanged.
```zsh
STUDENT_DATABASE_URL= RUN_DB_TESTS=1 npx cross-env APP_ENV=dev playwright test tests/db   # no access: named skip, no connection
npx cross-env APP_ENV=dev playwright test tests/db                                         # not opted in: named skip
RUN_DB_TESTS=1 npx cross-env APP_ENV=dev playwright test tests/db                          # live reads, only with DB6 approval
```

### Guided invariant (planned, not run)
`articles.status` is only `draft` or `published`. Owner: **the database**, through a CHECK constraint ([database map](../vault/wiki/01-framework/db-map.md), articles). Planned assertion: read the constraint definition from `pg_constraint` and expect exactly the two literals, instead of counting rows, which cannot fail while the constraint exists. Contrast, owned by the application and not provable from the database: comment email format ("no format check in the database") and draft visibility (Q5, Q6).

### Enforcement limits
- **Read-only enforcement: not verified.** No instructor-approved isolated disposable database exists, so no rejected-write probe ran (`INSERT` expected 25006, `SET TRANSACTION READ WRITE` 25001, two statements 42601). Write probes on the shared database are never run.
- No read-only role is issued: the login role may add, change and delete rows (rule 30 DB5). The planned protection is the read-only transaction on one connection, the extended protocol (one statement) and the read-only session default.
- Found in the installed `pg` source, unverified against a database: URL parameters override code settings (an `options=` parameter could undo the read-only session default; the plan refuses unknown URL parameters); `sslmode=require` is treated as `verify-full` unless the URL sets `uselibpqcompat=true`, unlike `psql`.

### Open before any live run
- Approval of the rule changes: CLAUDE.md "Not yet in scope: Database" (CRITICAL), rule 30 DB1, DB3, DB6 and rule 20 D7.
- Approval of each database session (DB6); `npm test` is allowed without a prompt, hence the planned `RUN_DB_TESTS=1` opt-in.
- Q9: no approved source names the seeded draft's owner.

## Final checks (Week 3)

**Status: all local checks pass; on dev, 33 of 34 discovered application tests passed and 1 failed (TC-API-070, product failure). The required Blog baseline is NOT complete:** 9 planned scenarios have no test, and the admin and other-author parts are blocked (Q8). No mentor review of these results is recorded.

### Code state and target
- Branch `week-3` at `764a3db`, in sync with `origin/week-3`. Uncommitted: only the person's journals in `vault/12-progress-report/`. No file under `tests/`, `pages/`, `env/` or `playwright.config.ts` changed since `c9f6f74` (2026-12-20).
- Target: dev, `https://dev.ai-orchestration-courses.com`, from `getTarget()`; `APP_ENV=dev` per command through `cross-env`, `BASE_URL` unset. Node v24.21.0, Playwright 1.61.1. No production request.
- Approval: the person approved the local checks (commands 1–5) and the dev API and UI runs (commands 6–7) of the reviewed audit plan on 2026-12-25.

### Results (2026-12-25 UTC)
| When | Command | Discovered | Passed | Failed | Skipped | Setup errors |
|---|---|---|---|---|---|---|
| 16:46:13 | `npm run test:safety` | 371 (framework, not application) | 371 | 0 | 0 | 0 |
| 16:46 | `npm run format:check`, `npm run lint`, `npm run typecheck` | — | exit 0 each | — | — | — |
| 16:46 | `npm run vault:check` (generated spec notes) | 12 specs | 12 current, 0 written | 0 problems | — | — |
| 16:46 | `node scripts/vault-sync.mjs --links` | 40 notes, 169 links | 0 errors | 0 warnings | — | — |
| 16:46 | `npm run test:list` | 34 tests in 12 files | — | — | — | — |
| 16:46:57–16:47:11 | `npx cross-env APP_ENV=dev playwright test tests/blog/api --reporter=list,json --retries=0` | 28 in 7 files | 27 | 1 (TC-API-070) | 0 | 0 |
| 16:47:12–16:47:24 | `npx cross-env APP_ENV=dev playwright test tests/blog/home.smoke.spec.ts tests/blog/article-detail.smoke.spec.ts tests/blog/category-filter.smoke.spec.ts tests/blog/categories.smoke.spec.ts tests/blog/role-sessions.spec.ts --reporter=list,json --retries=0` | 6 in 5 files | 6 | 0 | 0 | 0 |

- TC-API-070: "a guest must not receive a draft (got status 200)", one error; the same product failure as on 2026-12-20 ([Failures and corrections](#failures-and-corrections), Q5). Kept failing (rule 40, A5).
- An earlier approved API run (16:45:20–16:45:34 UTC, same command) gave the same 27 passed, 1 failed. A UI attempt right after it executed 0 tests ("No tests found": the five paths reached Playwright as one argument) and sent no request.
- Cleanup: in both API runs, the 5 delete steps raised no error, including in the failed test; each write test reads its ids back as 404 ([Cleanup proof](#cleanup-proof)). The UI run created no data and made 2 `AUTHOR` logins; logout does not revoke sessions (Q11). The UI run cleared `test-results/`, so the API failure trace is not kept.
- Output check: no demo account value, bearer token or JWT in any run output. Logs stay outside the repo.

### Application scenario count
Counted once each; separate from the 371 framework safety tests, retries, browser projects, fixture logins, agent-practice designs and the optional database tests.

| | Count |
|---|---|
| Planned (Week 2 browser 5, API 34, new browser 4) | **43** (the catalog Planned count was corrected from 42 on 2026-12-25) |
| Implemented and discovered | 34 (28 API, 5 Week 2 browser, TC-UI-063) |
| Passed in the final run | 33 |
| Failed | 1 (TC-API-070, product) |
| No test | 9: TC-API-011, 029, 030, 031, 040, 071; TC-UI-003, 004, 021 |

### Blog baseline map (final state)
Case-level detail: [coverage map](#coverage-map-required-blog-api-behaviour--source--case--test--result) and the [catalog baseline map](../vault/sources/test-catalog/index.md#baseline-map). Results below are from the final run on 2026-12-25.

| Behaviour | Passed | Failed | No test or part blocked (named blocker) |
|---|---|---|---|
| Authentication success and rejection | TC-API-010, 012, 013, 014, 015, 077 | — | TC-API-011 (lockout decision) |
| Session independence (API and browser fixtures) | TC-API-073, TC-UI-063 (guest and author) | — | Admin part of both (Q8) |
| Guest draft visibility | TC-API-020, 021, 022 | TC-API-070 (Q5) | TC-API-071 (Q6, Q8); TC-UI-021 (Week 4) |
| Test-owned article create, read, update, delete | TC-API-026, 075, 032 | — | Create and delete status decision (Q1) |
| Permissions: owner, other author, guest, admin | TC-API-028, 074; TC-API-060, 072 (guest and author or owner) | — | TC-API-029, 030, 031; other-author and admin parts of 060 and 072 (Q8) |
| Required-field and boundary validation | TC-API-023, 043; TC-API-027 (required fields) | — | Article minimum lengths (Q3); exact error statuses (Q2) |
| Comment ownership | TC-API-072 (guided case), 041; cascade observed in cleanup | — | TC-API-040 (Q9); other-author part of 072 (Q8) |
| Filtering and pagination | TC-API-024, 025, 076, 023; TC-UI-024 | — | — |
| Delay | TC-API-033, 042 (lower bound) | — | Cap value (Q4) |
| Privacy of the users payload | TC-API-063 (profile) | — | List part (Q8) |
| Role-based navigation (browser) | — | — | TC-UI-003, 004 (Week 4) |
| Week 2 browser tests | TC-UI-001 ×2, 024, 030, 064 | — | — |

### Week 3 evidence, by link
- T01 database access and privileges: [rule 30](../.claude/rules/30-db-postgres.md) DB8; T02 [database map](../vault/wiki/01-framework/db-map.md); T03 [Jira access](../vault/sources/jira/task03-access.md) and [safe-input samples](agent-quality/week-3-safe-input.md); T04 [catalog](../vault/sources/test-catalog/index.md) and its live sample; T05 [API checks](#api-checks-week-3-t05); T06 [role sessions](#authentication-and-role-sessions-week-3-t06); T07 [permissions and starting data](#permissions-and-starting-data-week-3-t07).
- T08 single designer: input [SCRUM-15](../test-design/inputs/SCRUM-15.md); design and review [SCRUM-15 AC2](../test-design/designs/SCRUM-15-AC2-2026-12-23.md) (decisions: TC-API-011 kept as Gap; N1 narrowed; N2 rejected; N3 folded into TC-API-011 and 012); [write-boundary record](../test-design/records/write-boundary-2026-12-23.md) (fixture unchanged; no write denial was triggered).
- T08B three designers: [SCRUM-29](../test-design/designs/SCRUM-29-variants-stock-2026-12-23.md), [SCRUM-33](../test-design/designs/SCRUM-33-listing-2026-12-23.md), [SCRUM-37](../test-design/designs/SCRUM-37-payment-matrix-2026-12-23.md); [digest](../test-design/records/T08B-digest-2026-12-23.md) (parallel run, 156 s; A-4 combined with TC-SAPI-021, decided by the person); [store cases](../vault/sources/test-catalog/store.md) (TC-SUI-052, TC-SAPI-074 new; store cases outside the Blog baseline).

### Optional work
- T09 database tests: chosen and planned, **not built**; 0 executed; read-only enforcement not verified (no approved disposable database). See [Optional database tests](#optional-database-tests-week-3-t09).
- Production: no read subset reviewed or run; every spec is dev-only (`runIfEnv(test, ['dev'])`).

### Unresolved
1. TC-API-070 product failure: defect report (a Jira write, separate approval) and Q5.
2. Blocked by identities or data: Q8 (admin, second author), Q9 (seeded comments), the TC-API-011 lockout decision.
3. Open source questions: Q1–Q7, Q10, Q11, Q13; store Q18–Q21; database Q16, Q17.
4. Records corrected 2026-12-25 after the self-review: the catalog Planned count (34 API, 43 in total); TC-API-070 status Failing (new legend term); the TC-DB and TC-SDB rows and the database baseline row (passed 2026-12-20); this file's opening line, T05 open issue 4 and the T09 `pg` line; rule 30 DB9, rule 45 T7 and rule 20 D7; the Jira note now records that `--env-file` passes the whole `.env`. Still open, each needing its own approved change: the CLAUDE.md scope and rule table, the guard and G8 lists for the Week 3 safety files, `npm test` on the allow list, the unused `pg` dependency, separate env files per connector, the machine name in changelog lines.
5. `npm test` runs write specs without a prompt (G4 gap); runs are made by explicit file lists.
