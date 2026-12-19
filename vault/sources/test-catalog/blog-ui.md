# Blog browser cases

Browser cases: the five Week 2 tests and the browser cases planned for Week 4. Back to the [catalog](index.md) (sources, legend, baseline map, open questions).

Seed: `jira-seed/jira-seed.json`, snapshot 2026-09-16. "Covered" means a test in this repo maps to the case and passed in the last recorded run: 5 passed on 2026-10-26 ([task10-note](../../../evidence/task10-note.md)).

Existing test titles carry no case ID. TC-UI-030 and TC-UI-024 appear only as code comments (`tests/blog/article-detail.smoke.spec.ts:9`, `tests/blog/category-filter.smoke.spec.ts:8`), which do not link a test to a dashboard (rule 40, A8). Titles are not changed in this catalog task; adding IDs to them needs an approved rename task.

## Week 2 tests (Covered)
| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Implementation |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-UI-001 | The environment banner shows DEVELOPMENT and article cards render on the dev home page | SCRUM-108 (seed) | G; dev | Open `/` | `env-banner` visible and contains DEVELOPMENT; at least one article card visible | Prod text (PRODUCTION) is TC-UI-002, deferred | P1 | Testing the wrong site | Covered | — | Two tests in `tests/blog/home.smoke.spec.ts`: "banner is visible and identifies DEVELOPMENT" and "first article card is visible and at least one card exists" |
| TC-UI-024 | The category filter narrows the list to that category | SCRUM-120 (seed) | G; a category with articles | Filter by Playwright | At least one card; every card's category is Playwright | No exact count (P8) | P2 | Wrong filter results | Covered | — | `tests/blog/category-filter.smoke.spec.ts` (ID in a comment only) |
| TC-UI-030 | The article page renders via slug navigation | SCRUM-121 (seed) | G | Open the first article from the list | URL `/articles/<slug>`; `article-detail` visible; `article-title` equals the clicked title | — | P2 | Readers cannot open articles | Covered | — | `tests/blog/article-detail.smoke.spec.ts` (ID in a comment only) |
| TC-UI-064 | A signed-in author sees the category list with at least one item | No seed definition matches; allocated 2026-12-20 for the existing test (Q15) | A | Log in through the form; open `/categories` | `category-list` visible with at least one `category-item` | Exact count not asserted (P8) | P2 | Authors cannot manage categories | Covered | — | `tests/blog/categories.smoke.spec.ts`. `category-list` and `category-item` were accepted on the passing test, not browser-observed (P9). |

## Planned for Week 4 (not implemented)
| ID | Case | Requirement | Preconditions | Action | Expected | Negative / boundary | P | Risk | Status | Blocked by | Implementation |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-UI-063 | Guest, author and admin browser contexts stay independent | Week 3 T04 baseline (2026-12-20) | Fixtures giving separate browser contexts for G, A and AD | Sign in A and AD in their own contexts; open the same pages in all three | The guest context still shows the guest navigation and is redirected from protected pages; A and AD each see their own account | Logout in one context and the others (Q11). Logout does not revoke the API token (observed 2026-12-19), so the case must not rely on logout to separate sessions. | P1 | A shared session gives the wrong permissions | New | Admin account (Q8) | None |
| TC-UI-003 | Guest navigation shows login; signed-in links are absent | SCRUM-109 (seed) | G | Open `/` | Login link visible; dashboard, logout and account links absent | — | P2 | Navigation exposes protected areas | Gap | — | None. The `nav-*` test IDs are not verified yet (P9). |
| TC-UI-004 | Signed-in navigation shows dashboard, categories, account and logout; login is absent | SCRUM-110 (seed) | A | Log in; open `/` | Those links visible; login link absent | — | P2 | Authors cannot reach their tools | Gap | — | None. `nav-*` test IDs not verified (P9). |
| TC-UI-021 | A draft article never appears on the public list | SCRUM-117 (seed) | G; an Own draft created by A through the API on dev | Open `/` as G | The Own draft's title is absent | Uses a test-owned draft, not the seed's "article 7" (Q9) | P1 | Disclosure of unpublished content | Gap | — | None |
