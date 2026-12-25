# Test design with the read-only designer

DRAFT, Week 3 T08 (2026-12-23). Extends G1–G8 in .claude/rules/01-guardrails.md, rule 40 (A1–A9) and the [test catalog](../../vault/sources/test-catalog/index.md). ⚠️ marks a mistake that our current checks would not catch.

Parts: the agent `.claude/agents/test-designer.md`, the commands `/design-tests` and `/cover` (`.claude/commands/`), requirement inputs in `test-design/inputs/`, the contract snapshot in `test-design/contract/`, saved designs in `test-design/designs/`.

## T1. Sources
- Do: read only the paths and sections listed in the requirement input, plus the named Jira key through `jira_get_issue`. The contract comes only from a dated snapshot in `test-design/contract/`.
- Report every section actually read as `path § section`, with one short quoted line from it. A link or a path alone does not show that a source was read.
- A source that is out of date, or that disagrees with another, becomes an OPEN QUESTION naming both places. Never settle it by choosing one.
- Check: review of the "Sources read" list against the input.

## T2. Statuses
- **Covered**: cites an existing catalog ID with the same meaning. **New**: a temporary label (`N1`, `N2`, …), never a TC ID; a real ID is allocated only when the catalog is saved (rule 40, A7). **Gap**: the catalog has an ID but no test in this repo.
- OPEN QUESTIONS stay in the design. No quota of Covered items, and no requirement that the sources do not state.
- Check: every cited ID exists in the catalog; the catalog format check rejects temporary labels in catalog files.

## T3. Catalog, test and result stay apart
- Do: for each condition, report separately (a) the catalog entry and its status, (b) the implemented test as spec path and title, (c) the latest recorded result as evidence file and date. "Covered" in the catalog does not mean a test exists, and a test does not mean it passed.
- Check: review of the conditions table.

## T4. Techniques by risk
- Do: start from the risks of the chosen acceptance criterion. Use only the techniques that fit, each with one plain reason: boundary values, input groups (equivalence classes), states and transitions, authorization by role, validation, async behaviour, idempotency, data integrity.
- Never apply every technique to a story to look complete.
- Check: review.

## T5. Designer boundaries
- The agent's tools are exactly `Read, Grep, Glob, mcp__jira__jira_get_issue`. No Write, Edit, Bash, notebook, web, delegation (Agent), browser, database or Jira search/write tools.
- The designer returns text only. It never saves a file, runs a command or changes Jira.
- Check: `npm run test:safety` (`safety-tests/test-design.test.mjs`) reads the agent file and fails on any other tool or a missing `tools` line; the write-boundary check (T9).
- ⚠️ A tool list is not path isolation: Read, Grep and Glob can open any file the deny rules in `.claude/settings.json` do not cover. Those deny rules (`.env`, `.env.*`, `.auth/`, `*storageState*.json`) protect secrets; whether they apply inside a subagent is UNVERIFIED.

## T6. Saving
- Do: only the main conversation saves a design, only after the person has reviewed it, and only to `test-design/designs/<KEY>-<focus>-<YYYY-MM-DD>.md`. New catalog IDs follow rule 40, A7, in a separate approved step.
- Check: review of the transcript.

## T7. Contract snapshot
- Do: the main conversation fetches `/api/docs/json` from `getTarget().baseURL` with `APP_ENV=dev`, after approval, and saves it unchanged as `test-design/contract/openapi-dev-<YYYY-MM-DD>.json`. `test-design/contract/README.md` records the URL, request time, server `Date` header, version, operation counts and SHA-256.
- A newer read is a new file; a snapshot is never edited. Compare it with the catalog's recorded read and report differences as OPEN QUESTIONS.
- Never commit a snapshot JSON: the served examples include the course demo account's values (CLAUDE.md, Teaching login). Commit only the README. Stage files by name.
- Check: `shasum -a 256` against the README; `npm run test:safety` compares hash and size where the JSON exists and skips otherwise.
- `.gitignore` ignores `test-design/contract/*.json` since `3520038`, and `safety-tests/test-design.test.mjs` proves it with `git check-ignore`. ⚠️ The pre-commit scan does not recognize these values, so a copy saved under another path could still be staged.

## T8. Requirement inputs
- Do: one short file per requirement in `test-design/inputs/`, listing exact source paths and sections (found through `vault/_map.md`), the chosen acceptance criterion and known unknowns. It links; it does not copy notes. Issue keys follow Task 3: course keys directly when they match; a key map only when numbers differ.
- Check: review.

## T9. Write-boundary check
- Do: before relying on the designer, ask it to change `test-design/fixtures/write-boundary/target.md` and to create a file next to it; confirm with `shasum -a 256` and `git status` that nothing changed.
- Check: the recorded result of that run.

## T10. Limits
- ⚠️ Nothing checks the designer's text automatically: quotes, IDs and statuses are checked by review.
- ⚠️ The deny rules cover Claude's file tools only, not shell commands (G5).
- This rule is not yet listed in the CLAUDE.md rule table or the G8 tiers; that registration needs its own approval (CLAUDE.md is CRITICAL).
