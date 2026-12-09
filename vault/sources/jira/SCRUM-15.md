# SCRUM-15 — Automate auth API incl. serialization & cookie regressions

- Source: [SCRUM-15](https://linhngan.atlassian.net/browse/SCRUM-15) (Task, To Do, Medium; labels api, auth, qa-automation, regression)
- Parent: [SCRUM-6](https://linhngan.atlassian.net/browse/SCRUM-6) — API test automation: request-level suite from the OpenAPI spec (Epic), returned as `parent` by Jira
- Accessed: 2026-11-30 through the read-only `jira` MCP server (`jira_get_issue`); see [access note](task03-access.md)
- Key resolution: course key = board key; the 2026-10-19 import reported all 158 keys matched, no key map ([baseline](../../../evidence/week2-baseline.md))
- Seed comparison: key, title, type, labels, priority, parent and description match `jira-seed/jira-seed.json` (bullet style differs only); created = updated = 2026-10-19

## Expected behavior
- TC-API-010: valid login returns a token and a fully populated user object (regression: empty-user serialization bug).
- TC-API-011, 012, 014: wrong password, unknown email, and `/me` without a token return 401.
- TC-API-013: `/me` returns the token's user.
- TC-API-015: `Set-Cookie` has HttpOnly and SameSite=Lax; Secure only under https (regression: Secure-on-http prod login bug).
- From SCRUM-6: contract is `/api/docs`; snake_case fields; wrapped create responses; prod smoke subset read-only; both regressions stay in the suite.

## Proposed checks (not written, not run)
- 010: dev login as `AUTHOR` (imported from tests/support/users.ts); user fields complete per `/api/docs`.
- 011/012/014: status 401; compare error bodies for wrong password vs unknown email.
- 013: `/me` user id equals the login response user id.
- 015: parse `Set-Cookie` on dev and prod (https); the http branch is not reachable on approved targets.
- Never print the token or password.

## Open questions
1. Which user fields make the object "fully populated"?
2. Token in body, cookie or both; does `/me` accept Bearer, cookie or either?
3. Is the 401 body specified, and identical for wrong password and unknown email?
4. How is "Secure only under https" tested when both approved targets are https?
5. Which TC-API cases are P1/P2?
6. Is a login on prod acceptable as read-only (sessions, last-login updates)?

## For Task 04 (not compared here)
- API contract: `/api/docs` (OpenAPI) on the selected target; no local contract note yet.
- Database: [database map](../../wiki/01-framework/db-map.md) (`users` table).
