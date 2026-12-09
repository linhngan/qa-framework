---
paths:
  - "tests/api/**/*.spec.ts"
  - "vault/sources/test-catalog/**"
---

# API tests against the OpenAPI contract

DRAFT, Week 3 T04. G1–G8 and rules 10, 20, 30-test-names still apply. Catalog: vault/sources/test-catalog/blog-api.md.

## A1. Contract source
- Do: read the contract from `/api/docs/json` on `getTarget().baseURL` (dev unless asked). Record fetch date (UTC) and a hash in the catalog. Never hard-code the URL.
- Where the contract is silent (error statuses, response shapes, lengths, caps), record an OPEN QUESTION with its other source (Jira, seed). Never fill the gap by guessing or from observed behaviour.
- The contract's examples include the teaching password; never copy example credentials anywhere.

## A2. Status, shape and meaning
- Each test asserts the relevant status, the response shape (required fields present, types right) and the meaning (who may do what, which rows come back).
- A valid 204 needs no body; do not assert one.
- A disclosure or defect seen on the target is recorded as a conflict, never as an expected pass.

## A3. Roles and sessions
- Guest, author and admin each use their own request context or browser context; never reuse a token across roles. Accounts come only from tests/support/users.ts (D2).

## A4. Writes
- Data-changing API tests follow G2/G3: `runIfEnv(test, ['dev'])`, each write and cleanup in a named `test.step` around `envGuard`. Use test-owned data; do not rely on seeded rows unless the catalog cites an approved starting-data source.

## A5. Case IDs and catalog format
- ID: `TC-` + uppercase family + `-` + digits + optional one lowercase suffix (e.g. a). Reuse a compatible existing family (`TC-API`, `TC-UI`).
- One ID = one definition. Reuse an existing ID only for the same case; never renumber or redefine one. New IDs are allocated once, when saving an approved catalog, as the next unused number in the family.
- In catalog tables, the first column is the ID as plain text or bold (no backticks), followed by the description. Existing headings that start with a compatible ID and a description may stay.
- Incompatible or conflicting older IDs are listed separately and left unchanged; no configuration is promised to translate them.

## A6. Test titles
- Every mapped individual test title starts with its exact case ID, then a readable behaviour: `test('TC-API-021 guest asking for drafts gets only published articles', …)`.
- A describe title, comment or separate mapping note alone does not link a test to its case.
- Do not rename existing tests outside an approved task.

## A7. Check
- Before saving a catalog: every first-column ID matches the format, appears once, and either matches an existing definition or was allocated in this save. `npm run vault:validate` passes.
- Limits: no dashboard is installed; this rule does not prove a test exists for each case.
