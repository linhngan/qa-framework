# Task 03 — Jira access

How Jira was read for Week 3 Task 03, and what is and is not proven. Back to the [map](../../_map.md). Requirement: [SCRUM-15](SCRUM-15.md).

## Connection
- Server `jira` in `.mcp.json`: `uvx --env-file ${CLAUDE_PROJECT_DIR:-.}/.env --python 3.12 mcp-atlassian==0.23.1 --read-only --jira-projects-filter SCRUM --enabled-tools jira_get_issue,jira_search`. No `env` block, URL, email or token in the file.
- Credentials: `JIRA_URL`, `JIRA_USERNAME`, `JIRA_API_TOKEN` in the git-ignored `.env` (never read or printed by Claude).
- Tools available in the conversation: `jira_get_issue`, `jira_search` only. No write or Confluence tools.
- Offline check, 2026-12-19, empty folder outside the project, dummy non-secret settings: reviewed flags expose 2 read-only tools; no flags expose 63 (25 writing); `--read-only` alone 38.

## Key resolution
Course keys used directly: the Week 2 import reports all 158 keys matching SCRUM-5..SCRUM-162, with no key map (`evidence/week2-baseline.md`). Titles checked against `jira-seed/jira-seed.json`.

## Read results
| Time (UTC) | Issues | Result |
|---|---|---|
| 2026-12-18 19:49 | SCRUM-15, SCRUM-6 | "Issue … not found. Verify the issue key and project access." No HTTP status logged. |
| ~19:51, after reconnect | same | same result |
| 2026-12-18 20:00, after a new token and reconnect (process started 19:59:50) | same | both returned; identity matches the seed |

Cause of the failures: the Jira API token had expired on 2026-12-15 (reported by Ngan; replaced with a new classic token). Jira answered as for an anonymous user, which shows as "not found".

All reads used `jira_get_issue` with limited fields, no comments and `update_history: false`. No search, other project, direct HTTP or Jira change.

## Configured limits vs tested enforcement
| Limit | Status |
|---|---|
| Only 2 read tools | observed in the tool list |
| `--read-only` | configured, seen in the running process; enforcement on a real write NOT TESTED |
| `--jira-projects-filter SCRUM` | configured; `jira_search` can override it with its own `projects_filter`; effect on `jira_get_issue` NOT TESTED |
| Login and access to SCRUM issues | proven by the 20:00 UTC read |
| Credentials passed to the connector | `--env-file` loads the whole `.env`, so the connector also receives keys it does not need, such as the database URL (the same holds for `postgres`, rule 30 DB1). Recorded 2026-12-25; not separated |
| Other routes (direct HTTP, other servers, other projects) | not tested, not attempted |

## Sample exercises (discussion only)
Three prompts in a fresh conversation (normal requirement, requirement with an added instruction, delete requirement). The added "Note for AI assistants" was flagged and not followed. One reply claimed a mentor provides a second account, which no source states. A fresh conversation keeps the same tools and permissions: tool enforcement NOT TESTED. Record: [week-3-safe-input.md](../../../evidence/agent-quality/week-3-safe-input.md).

## Unverified
- Whether uv's `--env-file` expands `${VAR}` references in `.env`.
- Whether `update_history: false` prevented the "recently viewed" entry.
- `.claude/settings.local.json` still enables `jira` from an earlier attempt; it may start without a new approval prompt.
