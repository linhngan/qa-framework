# Task 03 — Jira read access

- Server: `jira` in `.mcp.json`, `uvx … mcp-atlassian==0.23.1 --read-only --jira-projects-filter SCRUM --enabled-tools jira_get_issue,jira_search`; credentials come from `.env` via `--env-file` (not read, not recorded).
- Help check (2026-11-24, repeated 2026-11-30): run in an empty scratch folder with a stripped environment and no `--env-file`; reported version 0.23.1 and the three options.
- Loaded (2026-11-30): only `mcp__jira__jira_get_issue` and `mcp__jira__jira_search` in the conversation; the live process ran with the arguments above (`ps`). `--env-file` resolved to `./.env` because `CLAUDE_PROJECT_DIR` was unset; it worked because the session started in the project folder.
- Reads: `jira_get_issue` for SCRUM-15 and SCRUM-6 with `update_history: false`, `comment_limit: 0`; both returned. SCRUM-15 `parent` = SCRUM-6. No search, no other project, no write.
- Key resolution: no key map; the 2026-10-19 import reported all keys matched (reported by the user, not observed).

## Configured, not tested
- `--read-only` blocking writes: not tested; no write attempted.
- Project filter blocking other projects: not tested for `jira_get_issue` by key; `jira_search` accepts a `projects_filter` argument that overrides the configured filter, so never pass it.
- Other routes with the same token (Jira web, direct API): not limited by this connection.
- `update_history` defaults to true; a read without `false` updates the user's view history.

## Follow-up read: SCRUM-35 (optional store requirement)
- Source: [SCRUM-35](https://linhngan.atlassian.net/browse/SCRUM-35) — Automate store coupon math: SAVE10/WELCOME5/EXPIRED10/invalid (Task, To Do, Medium; labels api, coupon, qa-automation, store)
- Parent: [SCRUM-26](https://linhngan.atlassian.net/browse/SCRUM-26) — Store API automation: products/cart/coupon/checkout/payment/orders (Epic), returned as `parent`
- Read 2026-11-30: one `jira_get_issue` call, `fields` = summary, issuetype, status, priority, labels, parent, description, subtasks, created, updated; `update_history: false`, `comment_limit: 0`. No search, no other issue read.
- Key resolution: course key = board key (same method as SCRUM-15). Key, title, labels, parent and the 8 subtask keys and titles match `jira-seed/jira-seed.json`; created = updated = 2026-10-19.
- Subtasks: SCRUM-77..82 (TC-SAPI-030..034, 036), SCRUM-159 (TC-SAPI-072), SCRUM-160 (TC-SAPI-073).
- Example criterion (TC-SAPI-030): SAVE10 on a 5000 subtotal gives a 500 discount and a 4500 total (amounts appear to be cents).
- Open before coding: which account owns the cart for coupon calls; `tests/support/users.ts` has only the blog `AUTHOR`.
- Noted: the description says TC-SAPI-030..036, but the subtasks have no 035 and add 072 and 073.
- Coupon calls change a cart: dev-only writes (`runIfEnv`, `envGuard`, approval per G4). Contract and `coupons` table comparison: Task 04.
