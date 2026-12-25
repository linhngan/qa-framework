# Requirement input: SCRUM-15 (auth API)

Input for the read-only test designer (`.claude/rules/45-test-design.md`, T8). Week 3 T08, 2026-12-23. Links only; read the sections listed, nothing else.

## Issue key
`SCRUM-15`, a course key used directly: the Week 2 import matched all 158 keys to SCRUM-5..SCRUM-162 with no key map (`vault/sources/jira/task03-access.md` § Key resolution). No map is needed or used.

## Focus
AC2: "401 paths for wrong password / unknown email / missing token on /me (TC-API-011, 012, 014)" (chosen by the person, 2026-12-23).

## Sources (found through `vault/_map.md`)
| Path | Sections to read |
|---|---|
| `vault/sources/jira/SCRUM-15.md` | Source; Acceptance criteria (as written in Jira); Expected behaviour (plain language); Open questions |
| `vault/sources/jira/task03-access.md` | Key resolution; Read results; Unverified |
| `vault/sources/test-catalog/blog-api.md` | Authentication (rows TC-API-010 to TC-API-015 and TC-API-077); Live sample 2026-12-19 (dev) |
| `vault/sources/test-catalog/index.md` | Legend; Baseline map (row "Authentication success and rejection"); OPEN QUESTIONS (Q10, Q11, Q13) |
| `evidence/week3-checks.md` | API checks (Week 3 T05): Target and commands; Coverage map (the authentication rows); Open issues |
| `vault/wiki/01-framework/db-map.md` | Accounts § users (structure only, no values) |
| `test-design/contract/openapi-dev-2026-12-23.json` | Paths `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`. Provenance: `test-design/contract/README.md` |
| Jira `SCRUM-15` (optional) | `jira_get_issue`, fields summary, status, updated, description; to check whether the note read on 2026-12-18 is out of date |

## Known unknowns (still open; keep them visible)
- SCRUM-15 open questions 1–6: which fields make a user "fully populated"; the 401 body and whether wrong-password and unknown-email responses must be identical; `/me` with an invalid or expired token; how to cover "Secure only under https" when both targets use https; which auth checks may run in the prod smoke subset; token format, lifetime and transport.
- Catalog Q10 (response shapes), Q11 (logout does not revoke the bearer token), Q13 (SCRUM-15 questions carried over).
- The contract documents a 401 only for `POST /api/auth/login` (catalog § Sources).
