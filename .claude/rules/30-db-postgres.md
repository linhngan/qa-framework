# Database checks (postgres MCP)

DRAFT, Week 3 T01; DB9 added in Week 3 T07 (2026-12-20). Partly verified: the first reviewed read-only requests ran on 2026-12-18 UTC (DB8). Items marked UNVERIFIED are assumptions until a reviewed run records them. ⚠️ marks a mistake that our current checks would not catch. Extends D7 in .claude/rules/20-data-management.md; G1–G8 in .claude/rules/01-guardrails.md still apply.

## DB1. Connection and credentials
- Do: use only the `postgres` server in `.mcp.json`, or the two read-only `psql` scripts in DB9. The server: `uvx --env-file ${CLAUDE_PROJECT_DIR:-.}/.env --python 3.12 --with mcp~=1.0 --overrides ${CLAUDE_PROJECT_DIR:-.}/uv-overrides.txt postgres-mcp --access-mode=restricted`.
- The connector reads `DATABASE_URI` itself from the environment that uv loads from `.env`. `.mcp.json` has no `env` block for this server and no URI, host, user or password, and never gets one. Every other variable in `.env` also reaches the connector process.
- Never read or print `.env`, `DATABASE_URI` or any part of it (G5). Record connection errors redacted.
- The server stays off until a person approves it in Claude Code (project MCP approval, stored in the untracked `.claude/settings.local.json`). Never pre-approve it by editing settings, and never set `enableAllProjectMcpServers`.
- Check: review of `.mcp.json` and the transcript.
- ⚠️ The guard and the pre-commit scan do not recognize a `postgresql://user:password@…` URI. A pasted connection string in a tracked file passes both.
- ⚠️ `.claude/settings.local.json` still enables `postgres` from an earlier attempt (seen 2026-12-19). Until the person resets their project choices, the server may start without a new approval prompt.

## DB2. Keep three layers apart
Never treat one layer as proof of another.
- Connector restrictions (source: postgres-mcp 0.3.0 code, read in an earlier session; not re-read for this attempt; not observed against a database): in restricted mode every statement is parsed by pglast and only allowed statement types, functions and extensions pass; each query runs in a read-only transaction and is rolled back; a 30-second client-side timeout applies.
- Database permissions: what the role is actually granted. Expected rights come only from the mentor-issued permission matrix (DB5). Observed rights are findings, never the definition of what is allowed.
- Observed on 2026-12-18 (DB8):
  - Restricted mode accepted every DB5 audit query, including `has_table_privilege`, `has_schema_privilege`, `has_database_privilege`, `has_sequence_privilege`, `pg_has_role`, `format` and `unnest`.
  - `${CLAUDE_PROJECT_DIR}` was not set when `.mcp.json` was expanded: the running process received `./.env` and `./uv-overrides.txt` (the `.` fallback), resolved from the working directory.
  - The running connector used pglast 7.21 (through `uv-overrides.txt`) and parsed every audit SELECT. Other statement types remain untested.
- UNVERIFIED behavior:
  - The parser accepts `CREATE EXTENSION`, `VACUUM`, `ANALYZE` and `PREPARE`. Whether the read-only transaction blocks each one is assumed, not observed.
  - The client-side timeout may not cancel the query on the server.
  - Whether `${CLAUDE_PROJECT_DIR}` is set in other launch contexts (for example a different editor or the CLI); without it the `.` fallback depends on the working directory.
  - Whether an inherited `DATABASE_URI` takes precedence over the value in `.env`.
  - `postgres-mcp` is not version-pinned: each start may resolve a newer release.
  - Row-level security may filter counts.

## DB3. Allowed reads
- Do: read-only `SELECT` through `execute_sql`, and the `list_schemas`, `list_objects` and `get_object_details` tools, limited to:
  - identity: `current_user`, `session_user`, `current_database()`, `now()`;
  - catalog metadata: schema and table names, filtered to the approved tables;
  - structure of the approved tables: column names and types, nullability, defaults, and primary key, foreign key, unique and check constraints (Week 3 T02, [database map](../../vault/wiki/01-framework/db-map.md)); never column values;
  - aggregate counts with a timestamp, for example `SELECT count(*) AS user_count, now() AS counted_at FROM <schema>.users;`;
  - role attributes, memberships, ownership and effective grants (DB5);
  - in the DB9 scripts only: orphan counts per foreign key (`count(*)` with `NOT EXISTS` on the parent `id`) and article counts per `status`;
  - in the DB9 scripts only, for the store facts (TC-SDB-002), by the mapping in the [starting data](../../vault/sources/database/starting-data.md#how-a-fact-finds-its-row): `products.price_cents`, `product_variants.stock`, and `coupons.kind`, `value`, `min_subtotal_cents`, `active` and `expires_at`. `products.name`, `product_variants.label` and `coupons.code` are used only in `WHERE` to find the row, never returned. Non-personal store values; columns approved 2026-12-20, mapping approved 2026-12-21 by the person (not confirmed by the mentor).
- Approved tables (DB5 matrix): blog `articles`, `categories`, `comments`; store `products`, `product_variants`, `coupons`, `carts`, `cart_items`, `orders`, `order_items`, `payments`; and `users`. Schema: not stated in the matrix. Confirm it from the catalog, never by guessing.
- Record a count with its date and time. Never fail a check on a count: compare it only with the approved starting data (DB9) and record a difference as drift.
- Check: review every query before it runs.

## DB4. Forbidden
- Personal rows: no `SELECT *` on user tables, and no emails, names or other personal columns, even in a single row.
- Mutation or "can I write?" probes, DDL, `CREATE EXTENSION`, `VACUUM`, `ANALYZE`, `EXPLAIN ANALYZE`, `PREPARE`.
- The tools `analyze_workload_indexes`, `analyze_query_indexes`, `analyze_db_health` and `get_top_queries`: they create extensions, read statistics, or expose other users' query text.
- `--access-mode=unrestricted`, or any change to the server arguments without review.
- Check: review of the transcript.
- ⚠️ Restricted mode allows some of these at the parser level (DB2). Only review stops them.

## DB5. Permission audit against the mentor's matrix
- Do: compare observed rights with the matrix, item by item, in an expected-vs-observed table:
  - role attributes from `pg_roles` for `current_user` (superuser, create role, create database, login, replication, bypass RLS, connection limit, `rolconfig`);
  - memberships from `pg_auth_members`, and inherited membership with `pg_has_role`;
  - ownership: objects (`pg_class.relowner`), schemas (`pg_namespace.nspowner`) and the database (`pg_database.datdba`) owned by `current_user`;
  - effective grants: `has_database_privilege` (CONNECT, CREATE, TEMP), `has_schema_privilege` (USAGE, CREATE), `has_table_privilege` (SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER) and `has_sequence_privilege`, including grants to PUBLIC.
- If the matrix is missing or unclear, stop and ask. If a Jira ticket says something different, the matrix wins (stated in the matrix). Report a mismatch; never "fix" it.
- Mentor-issued permission matrix (source: the mentor's list as pasted by Ngan Nguyen on 2026-12-19; for Week 3 Task 01 and Task 07). Original wording:

  > Your permission group: qa_student
  > Blog tables (articles, categories, comments): read, add, change, delete.
  > Store tables (products, product_variants, coupons, carts, cart_items, orders, order_items, payments): read, add, change, delete.
  > users: read and add only. No change, no delete.
  > ID counters (sequences): usable.
  > Table structure, logins and roles, TRUNCATE, superuser: nothing.

- Expected rights, translated to PostgreSQL privileges:

  | Object | Expected | Expected denied |
  |---|---|---|
  | Group role | login role is a member of `qa_student` | — |
  | Blog tables `articles`, `categories`, `comments` | SELECT, INSERT, UPDATE, DELETE | TRUNCATE |
  | Store tables `products`, `product_variants`, `coupons`, `carts`, `cart_items`, `orders`, `order_items`, `payments` | SELECT, INSERT, UPDATE, DELETE | TRUNCATE |
  | `users` | SELECT, INSERT | UPDATE, DELETE, TRUNCATE |
  | Sequences (ID counters) | usable: USAGE (reading confirmed 2026-12-21) | — |
  | Table structure | nothing: owns no table, schema or database; no CREATE on the schema (reading confirmed 2026-12-21) | ALTER, DROP, CREATE |
  | Logins and roles | nothing | CREATEROLE |
  | Superuser | nothing | SUPERUSER |

- Two readings, confirmed by the person on 2026-12-21 (the observed rights on 2026-12-18 and 2026-12-21 fit both; not confirmed by the mentor): "usable" sequences as USAGE, and "table structure: nothing" as owning nothing with no CREATE on the schema (in PostgreSQL only an owner can ALTER or DROP).
- Not stated in the matrix (record as observed, never as a mismatch): schema name, CREATEDB, REPLICATION, BYPASSRLS, connection limit, REFERENCES, TRIGGER, sequence SELECT/UPDATE, database TEMP.
- ⚠️ The role is expected to hold INSERT, UPDATE and DELETE. The database will not stop a write by Claude; only restricted mode (DB2) and review (DB4, DB6) do.
- Check: review of the audit table.

## DB6. Approval
- Do: describe the exact queries and get human approval before every database session, including read-only ones. Any change to the database is out of scope (G1, G4).
- Check: review of the transcript.

## DB7. Recorded deviation: pglast override
- `uv-overrides.txt` (project root) replaces the `pglast==7.2.0` pin in postgres-mcp 0.3.0 with `pglast==7.21`.
- Reason: postgres-mcp pins pglast 7.2.0, which PyPI no longer serves (as reported; not checked from this project). An offline check on 2026-12-19 showed that 7.2.0 is not in the local uv cache and 7.21 is.
- Remove `uv-overrides.txt` and its `--overrides` arguments in `.mcp.json` once a fixed connector release is published. Check for one each week.
- Check: review.

## DB8. Access results record
- Status: first reviewed reads ran on 2026-12-18, 18:38–18:40 UTC (2026-12-19 local, UTC+7), through `execute_sql` and `list_schemas` of the restricted `postgres` server. Read-only catalog, grant and count queries only; no write was attempted.
- Server: the running process had `--access-mode=restricted` and the arguments in DB1 (checked with `ps`, connection values not shown). It was started at the beginning of the Claude session, not relaunched after the `.mcp.json` edit; its arguments match the file.
- Setup check reported by the person, not observed through this server: `psql` connected and `current_user` returned `student_linhngan` (2026-12-19).
- Connection: the first `execute_sql` failed with `SSL SYSCALL error: Operation timed out` (client/network layer; no PostgreSQL error, no connector validation error). `list_schemas` then succeeded, and the same query passed on its one retry. Cause: unknown; a stale pooled connection is likely, not confirmed.
- Actual results:
  - `current_user` and `session_user`: `student_linhngan`; database `codemify_sandbox` (`SELECT current_user, session_user, current_database(), now()`, 18:38:55 UTC).
  - Schemas: `information_schema`, `pg_catalog`, `public` (`list_schemas`). All 12 approved tables are ordinary tables in `public` (`pg_class` filtered to the approved names).
  - User count: 4 (`SELECT count(*) FROM public.users`, counted at 18:39:01 UTC). Record only; never assert it.
  - No private rows and no credentials were read or recorded.
- Observed access facts (all `execute_sql`, 2026-12-18 18:39–18:40 UTC; grants are effective rights from `has_*_privilege`, including inherited ones):

  | Item | Expected (DB5) | Observed | Match |
  |---|---|---|---|
  | Group role | member of `qa_student` | member, rights inherited (`pg_has_role` MEMBER and USAGE true); no admin option | yes |
  | Superuser | not SUPERUSER | `rolsuper` false | yes |
  | Logins and roles | not CREATEROLE | `rolcreaterole` false | yes |
  | Table structure | owns nothing; no CREATE on the schema | owns 0 relations, 0 schemas, 0 databases; `public` CREATE false | yes |
  | Blog tables (3) | SELECT, INSERT, UPDATE, DELETE; no TRUNCATE | SELECT, INSERT, UPDATE, DELETE true; TRUNCATE false | yes |
  | Store tables (8) | SELECT, INSERT, UPDATE, DELETE; no TRUNCATE | SELECT, INSERT, UPDATE, DELETE true; TRUNCATE false | yes |
  | `users` | SELECT, INSERT; no UPDATE, DELETE, TRUNCATE | SELECT, INSERT true; UPDATE, DELETE, TRUNCATE false | yes |
  | Sequences (12, one per table) | usable (USAGE) | USAGE true on all 12 | yes |

  Not stated in the matrix, recorded as observed: CREATEDB false, REPLICATION false, BYPASSRLS false, connection limit -1 (none), `rolconfig` null; database CONNECT true, CREATE false, TEMP true; `public` USAGE true; REFERENCES and TRIGGER false on all 12 tables; sequence SELECT true, UPDATE false; no grants to PUBLIC on tables in `public` (`information_schema.table_privileges`). No elevated rights were found.
- Denied operation (guided practice): UPDATE on `users`. `has_table_privilege(current_user, 'public.users', 'UPDATE')` returned false (18:40 UTC): the login role has not been granted the right to change existing user rows. This was a metadata read only; no UPDATE was attempted, so nothing was blocked.
- Limitations:
  - Metadata shows what the role is granted, not what the application allows or what a real statement would do.
  - Row-level security can hide rows from counts.
  - Restricted mode adds its own refusals (DB2). Record which layer refused a read: the connector (validation error), PostgreSQL (permission error) or the client (timeout).
  - One run, one point in time: grants can change without notice.
- Repeatable scripts for these checks: DB9. This section records one-off reviewed results only.
- Check: review. Each result needs a date and a source.

## DB9. Read-only check scripts (Week 3 T07)
- Scripts: `scripts/verify-student-fence.sh` (the DB5 matrix by grants) and `scripts/seed-integrity.sh` (counts, article status, orphans and store facts against [starting data](../../vault/sources/database/starting-data.md)), with shared helpers in `scripts/db-lib.sh`. Run with `bash scripts/<name>.sh` from the project root. They need `psql` and Bash 3.2 or later. Approved by the person on 2026-12-20 (option A and this rule change). Every run still needs approval (DB6).
- Connection: `STUDENT_DATABASE_URL` from the environment, or else only that key from `.env` (quotes and Windows CR removed). The script splits it into `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` and `PGSSLMODE`, clears other inherited `PG*` variables, and never passes the URL on a command line or prints it or any part of it. Supported: `postgresql://` or `postgres://`, one host, optional port and database, and the options `sslmode`, `connect_timeout` and `application_name`; anything else stops with a configuration error.
- Session: `default_transaction_read_only=on`, `statement_timeout=30000` (30 s), `connect_timeout` 10 s unless the URL sets it, `psql -X -w` (no startup file, never a password prompt), `ON_ERROR_STOP`, and each query batch in `BEGIN READ ONLY … ROLLBACK`.
- Queries: catalog, `has_*_privilege`, `pg_has_role` and `count(*)` only (DB3). No `SELECT *`, no personal column, no write, DDL, denial probe, role change or reset.
- Expected values: the fence script uses the DB5 matrix; the seed script reads only the `seed-facts` block in the starting-data note and holds no value of its own. A `drift` count that differs is reported as DIFF with the time and never fails. A `fixed` store fact that differs fails as `data-mismatch` (shared tables: reported with the time, never repaired). A fact rule that finds no row or several rows fails as `identity-not-found`: the mapping is then wrong for this database.
- Output: tab-separated lines `PASS`, `FAIL`, `DIFF`, `UNVERIFIED`, `RECORD`, `ERROR`, then `SUMMARY`. psql's own error text is never printed (it can name the host and user); a short reason is shown instead. The role name is not printed.
- Exit codes: 0 all required checks pass; 1 permission or data mismatch; 2 connection failure; 3 SQL error or unreadable response; 4 configuration error (no `psql`, no URL, unreadable URL, bad facts block); 5 a required check is unverified. 2, 3 and 4 stop the run; 1 wins over 5.
- The two DB5 readings (sequence USAGE, TC-DB-038; no CREATE on the schema, part of TC-DB-035) were confirmed on 2026-12-21, so these checks report PASS or FAIL. Setting `READING_*_CONFIRMED=no` in the fence script turns them back into UNVERIFIED. Either script can exit 0.
- Offline proof: `safety-tests/db-scripts.test.mjs` (part of `npm run test:safety`) runs the scripts with a fake `psql`, a clean environment and fake connection values: configuration, URL, connection, SQL, permission and unreadable-response errors, read-only SQL, the store-fact mapping (match, mismatch, no match, several matches), and the absence of connection values from the output.
- ⚠️ `PGPASSWORD` is in the psql process environment. On macOS another user cannot read it, but the same user's processes can (`ps -E`). A command line would be readable by every user, which is why it is not used.
- ⚠️ Nothing checks the `.sh` files for lint or formatting, and the pre-commit secret scan does not recognize a `postgresql://` URI (DB1).
- The scripts ran against the shared database on 2026-12-20 with approval: fence 91 PASS and seed 39 PASS with 6 drift DIFF, both exit 0 ([evidence](../../evidence/week3-checks.md#permissions-and-starting-data-week-3-t07)). Otherwise the SQL is checked by review and the fake `psql`; each new run still needs approval (DB6).
- Check: review; `npm run test:safety`.
