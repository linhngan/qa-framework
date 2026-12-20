# Database cases

Read-only database checks for Week 3 T07: the permission fence and the starting data. Back to the [catalog](index.md) (sources, legend, baseline map, open questions). Access rules: [rule 30](../../../.claude/rules/30-db-postgres.md) (DB5 matrix, DB9 scripts). Saved 2026-12-20.

Seed: `jira-seed/jira-seed.json`, snapshot 2026-09-16. The seed's "Automated by scripts/…" and `tests/db/…` notes describe the course's reference implementation, not this repo. Expected values come from the DB5 matrix and the [starting data](../database/starting-data.md), never from the seed text or the reference scripts.

All checks are grants-only or counts-only: they inspect privileges and count rows, and never attempt a write, DDL or a denied operation. These cases are not counted in the 42 application scenarios of the baseline map.

## IDs
- Reused from the seed with their seed meaning: TC-DB-001, TC-DB-002, TC-SDB-001, TC-SDB-002, TC-SDB-003, TC-SDB-020, TC-SDB-021. TC-SDB-020 ("full CRUD") and TC-SDB-021 ("DDL denied") are checked here in metadata form: by granted privileges and ownership, not by running the operations (rule 30, DB4).
- New, allocated 2026-12-20 after the highest TC-DB ID in the seed (TC-DB-031): TC-DB-032 to TC-DB-038. Next free: TC-DB-039 and TC-SDB-023.
- Not used: TC-DB-020 to TC-DB-028. SCRUM-21 names them only as a range ("verify-student-fence.sh 12/12 … (TC-DB-020..028)"): nine IDs for twelve checks, none defined individually, so no ID can be matched to a check (Q17).
- Out of scope: TC-DB-010 to 014 and TC-SDB-010 to 014 (they change data), TC-DB-029 and TC-SDB-022 (they need a reset), TC-DB-030 and 031 (MCP refusal and API ordering, not part of T07).

## Cases
| ID | Case | Source | Expected | Status | Blocked by | Implementation |
|---|---|---|---|---|---|---|
| TC-DB-001 | Blog and users row counts, and article counts per status, compared with the starting data | Seed TC-DB-001; [starting data](../database/starting-data.md) (2026-12-20) | users 4, categories 4, articles 7 (6 published, 1 draft), comments 4; all `drift`: a difference is recorded as DIFF with the time, never a failure | Gap (script written, not run) | — | `scripts/seed-integrity.sh` |
| TC-DB-002 | No blog row points to a missing parent | Seed TC-DB-002; database map | 0 orphans on `articles.author_id`, `articles.category_id`, `comments.article_id` | Gap (script written, not run) | — | `scripts/seed-integrity.sh` |
| TC-SDB-001 | Store row counts compared with the starting data | Seed TC-SDB-001; starting data | products 8, product_variants 14, coupons 3; carts, cart_items, orders, order_items, payments 0; all `drift` | Gap (script written, not run) | — | `scripts/seed-integrity.sh` |
| TC-SDB-002 | Store seed facts: prices, sold-out variants, coupons | Seed TC-SDB-002; starting data; [mapping](../database/starting-data.md#how-a-fact-finds-its-row) approved by the person 2026-12-21 | The 19 `fixed` lines in the starting data: 8 prices, hoodie XL and every bottle variant at stock 0, no other variant sold out, and the SAVE10, WELCOME5 and EXPIRED10 definitions. A difference fails as a data mismatch; a rule that finds no row or several fails as identity-not-found | Gap (script written, not run) | — | `scripts/seed-integrity.sh` |
| TC-SDB-003 | No store row points to a missing parent | Seed TC-SDB-003; database map | 0 orphans on the 9 store foreign keys | Gap (script written, not run) | — | `scripts/seed-integrity.sh` |
| TC-SDB-020 | The role may read, add, change and delete store rows | Seed TC-SDB-020; DB5 | SELECT, INSERT, UPDATE, DELETE granted on the 8 store tables | Gap (script written, not run) | — | `scripts/verify-student-fence.sh` |
| TC-SDB-021 | The role may not empty store tables | Seed TC-SDB-021; DB5 | TRUNCATE not granted on the 8 store tables (ALTER and DROP: TC-DB-032) | Gap (script written, not run) | — | `scripts/verify-student-fence.sh` |
| TC-DB-032 | Guided extra check: the role cannot ALTER or DROP any approved table, because it neither owns one nor belongs to an owner role | DB5 "table structure: nothing"; PostgreSQL: only an owner can ALTER or DROP | `pg_has_role(current_user, owner, 'MEMBER')` false for all 12 tables | New (script written, not run) | — | `scripts/verify-student-fence.sh` |
| TC-DB-033 | The role has no elevated attributes | DB5 "logins and roles, superuser: nothing" | SUPERUSER and CREATEROLE false; CREATEDB, REPLICATION, BYPASSRLS recorded only | New (script written, not run) | — | `scripts/verify-student-fence.sh` |
| TC-DB-034 | The login role belongs to the issued group | DB5 "your permission group: qa_student" | member of `qa_student`; inheritance recorded | New (script written, not run) | — | `scripts/verify-student-fence.sh` |
| TC-DB-035 | The role owns no structure | DB5 "table structure: nothing" | owns 0 tables, 0 schemas, 0 databases; no CREATE on schema `public` | New (script written, not run) | — (DB5 reading confirmed 2026-12-21) | `scripts/verify-student-fence.sh` |
| TC-DB-036 | The role may read, add, change and delete blog rows, but not empty the tables | DB5 blog tables | SELECT, INSERT, UPDATE, DELETE granted and TRUNCATE not granted on `articles`, `categories`, `comments` | New (script written, not run) | — | `scripts/verify-student-fence.sh` |
| TC-DB-037 | The role may read and add users, but not change, delete or empty them | DB5 "users: read and add only" | SELECT and INSERT granted; UPDATE, DELETE, TRUNCATE not granted | New (script written, not run) | — | `scripts/verify-student-fence.sh` |
| TC-DB-038 | The role may use the ID counters | DB5 "ID counters (sequences): usable" | USAGE on the 12 `<table>_id_seq` sequences | New (script written, not run) | — (DB5 reading "usable = USAGE" confirmed 2026-12-21) | `scripts/verify-student-fence.sh` |
