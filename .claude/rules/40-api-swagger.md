---
paths:
  - "tests/**/api/**"
  - "vault/sources/test-catalog/**"
---

# API tests from the OpenAPI document

DRAFT, Week 3 T04 (2026-12-20). Extends G1–G8 in .claude/rules/01-guardrails.md and D1–D7 in .claude/rules/20-data-management.md. Cases live in the [test catalog](../../vault/sources/test-catalog/index.md). ⚠️ marks a mistake that our current checks would not catch.

## A1. Sources
- Do: read the contract from `/api/docs/json` on `getTarget().baseURL` and record the read date. The requirement sets the meaning; the contract sets endpoints, parameters and documented shapes. Never invent an endpoint, field, status or limit. Put a disagreement between sources in the catalog as an OPEN QUESTION.
- Check: review against the catalog's source column.

## A2. Assert status, shape and meaning
- Do: assert the exact status; the shape (required fields present with the documented types, snake_case names, no secret field such as `password_hash`); and the meaning (for example, the /me id equals the login id, and every listed item is published). A valid 204 needs no body; do not assert one. A status-only check is not enough.
- Check: review.

## A3. Roles and sessions
- Do: give each role its own request or browser context. Never share a token between roles. A guest sends no Authorization header and no cookie. Credentials come only from tests/support/users.ts.
- Check: review; `grep -rn "@codemify.test" tests pages` matches only tests/support/users.ts.

## A4. Writes
- Do: dev only (`runIfEnv`), each write inside `test.step` and `envGuard`, test-owned `qa-auto-` data, cleanup by ID (G1–G3, D3–D5).
- Check: review.
- ⚠️ A direct request that is not wrapped in `envGuard` is not blocked on prod (G1).

## A5. Observed is not expected
- Do: take the expected result from the requirement. A known defect or disclosure is never asserted as a pass because it is observed. Record the conflict in the catalog and link its open question.
- Check: review of the catalog's CONFLICT entries.

## A6. Timing
- Do: assert only a lower bound for `?delay`. No `waitForTimeout` and no tight upper limit. Assert a cap only once its value is documented.
- Check: `grep -rn waitForTimeout tests pages` should print nothing.

## A7. Stable IDs and catalog format
- Do: an ID matches `^TC-[A-Z]+-\d+[a-z]?$`: `TC-`, an uppercase family, a hyphen, digits and at most one lowercase suffix. Reuse an existing compatible family, and the existing ID for the same case. Never renumber an existing ID or change its meaning. Allocate a new ID once, at approved saving, after the highest ID in its family.
- Each ID is defined exactly once in `vault/sources/test-catalog/`, with the ID in the first column of a case table as plain text or bold (no code backticks), followed by the case description. An existing heading that begins with the same ID and a description may stay.
- Ranges in acceptance criteria ("TC-API-010..015") are references, not definitions. Flag an incompatible older ID next to its catalog entry; never renumber it, and never promise that configuration can translate it.
- Check: the one-off format check in the catalog index.

## A8. Test titles
- Do: each mapped individual test title starts with exactly one case ID, followed by a readable behaviour description as in N1 (.claude/rules/30-test-names.md), for example `test('TC-API-010 author login returns a token and a complete user', …)`. A `test.describe` title, a comment or a separate mapping note alone does not link the test to a dashboard.
- Existing tests keep their titles until an approved rename task.
- Check: `npm run test:list`.

## A9. Limits
- No automated check enforces A1–A8. The format check is a one-off command, not a permanent tool, and no dashboard is installed.
- The contract documents only a 200 response for most operations, so expected error statuses rest on requirements and open questions.
- This rule is not yet listed in the CLAUDE.md rule table or the G8 tiers; that registration needs its own approval (CLAUDE.md is CRITICAL).
