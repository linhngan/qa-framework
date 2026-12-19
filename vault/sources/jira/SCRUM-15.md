# SCRUM-15 — Automate auth API incl. serialization & cookie regressions

Requirement read from Jira (read-only). Back to the [map](../../_map.md). Access details: [Task 03 access note](task03-access.md).

## Source
- Issue: [SCRUM-15](https://linhngan.atlassian.net/browse/SCRUM-15) (Task, To Do; labels: api, auth, qa-automation, regression).
- Parent: [SCRUM-6](https://linhngan.atlassian.net/browse/SCRUM-6), Epic "API test automation: request-level suite from the OpenAPI spec" (To Do; labels: api, qa-automation).
- Read: 2026-12-18 20:00 UTC with `jira_get_issue` (fields: summary, issuetype, status, parent, labels, description).
- Identity: course keys, confirmed by the Week 2 import (`evidence/week2-baseline.md`: all 158 keys match SCRUM-5..SCRUM-162; no key map). Key, title, type, parent, labels and description match `jira-seed/jira-seed.json` (version 2026-09-16), except bullet style.

## Acceptance criteria (as written in Jira)
- Login happy path returns token AND fully-populated user object — guards the empty-user serialization bug (TC-API-010)
- 401 paths for wrong password / unknown email / missing token on /me (TC-API-011, 012, 014)
- /me returns the token's user (TC-API-013)
- Set-Cookie flags: HttpOnly, SameSite=Lax, Secure only under https — guards the Secure-on-http prod login bug (TC-API-015)

Covers: TC-API-010..015.

## Parent epic (SCRUM-6), in short
Automate the REST API per `/api/docs` (meta, auth, articles, categories, comments, users). Assert status, shape and meaning (authorization, validation, published-only rules); snake_case fields; wrapped create responses. Done when all P1/P2 API cases are automated, a prod smoke subset runs read-only, and the two fixed bugs stay as permanent regression tests.

## Expected behaviour (plain language)
1. A correct login returns a token and a complete user object.
2. Wrong password, unknown email, and `/me` without a token are refused with 401.
3. `/me` returns the user who owns the token.
4. The login cookie is HttpOnly and SameSite=Lax, and Secure only on https.

## Proposed checks (not written or run)
| Case | Check |
|---|---|
| TC-API-010 | `AUTHOR` login: 200, non-empty token, required user fields non-empty, no password field |
| TC-API-011, 012 | wrong password and unknown email: 401 each; bodies compared (open question 2) |
| TC-API-013 | `/me` with the token: 200, same user id as the login |
| TC-API-014 | `/me` without a token: 401 |
| TC-API-015 | `Set-Cookie` after login: HttpOnly, SameSite=Lax, Secure on https; the http branch is not reachable on approved targets |

## Open questions
1. Which user fields count as "fully populated"?
2. Expected 401 body or error code; must wrong-password and unknown-email responses be identical?
3. Expected result for `/me` with an invalid or expired token.
4. Cookie name; how to cover "Secure only under https" when both approved targets use https.
5. Which auth checks may run in the prod smoke subset, given that login creates a session (G1)?
6. Token format, lifetime and transport.

## For Task 04 (not compared here)
- API contract: `/api/docs/json` on `getTarget().baseURL` (login, `/me`, response shapes).
- Database map: [users](../../wiki/01-framework/db-map.md#users) (which fields may be empty; `password_hash` must never appear in a response).
