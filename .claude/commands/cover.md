---
description: Read-only coverage report for a saved design, keeping catalog, implemented tests and run results separate
argument-hint: <design path under test-design/designs/>
---

Report coverage for the saved design `$ARGUMENTS` (rule `.claude/rules/45-test-design.md`, T3).

1. Check that `$ARGUMENTS` is one existing file under `test-design/designs/`. If not, stop and say why.
2. Launch the `test-designer` agent with: "Coverage mode. Saved design: `$ARGUMENTS`."
3. Show its full reply unchanged.
4. Check that every item reports the catalog entry, the implemented test and the last recorded result separately, and that mismatches appear as OPEN QUESTIONS.
5. Change no file. Any follow-up (catalog edits, new tests) needs its own approved task.
