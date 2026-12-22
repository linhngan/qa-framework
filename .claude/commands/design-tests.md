---
description: Run the read-only test-designer on one requirement input and show its design for review
argument-hint: <input path under test-design/inputs/>
---

Run the read-only test designer on `$ARGUMENTS` (rule `.claude/rules/45-test-design.md`).

1. Check that `$ARGUMENTS` is one existing file under `test-design/inputs/`. If not, stop and say why.
2. Read the input. If its Focus line names no acceptance criterion, stop and ask the person to choose one.
3. Launch the `test-designer` agent with: "Design mode. Requirement input: `$ARGUMENTS`."
4. Show its full reply unchanged.
5. Check the reply and list any problem:
   - every Covered ID exists in `vault/sources/test-catalog/`;
   - New items use temporary labels (`N1`, …), never TC IDs;
   - every source listed under "Sources read" has a quoted line;
   - catalog, implemented test and last result are reported separately.
6. Do not save anything. Ask the person whether to save it, and only after approval write it to `test-design/designs/<KEY>-<focus>-<YYYY-MM-DD>.md` (rule 45, T6).
