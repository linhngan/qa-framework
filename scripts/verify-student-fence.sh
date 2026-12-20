#!/bin/bash
# verify-student-fence.sh: compare the login role's database rights with the mentor's
# permission matrix (rule 30, DB5), Week 3 T07. Read-only and grants-only: it inspects the
# catalog and has_*_privilege results, and never attempts the operations themselves.
#
#   bash scripts/verify-student-fence.sh
#
# Needs STUDENT_DATABASE_URL (environment, or that one key in .env) and psql. Output is
# tab-separated: RESULT, case ID, check, expected, observed, then class or reason.
# Exit: 0 all pass, 1 permission mismatch, 2 connection failure, 3 SQL error or unreadable
# response, 4 configuration error, 5 a required check is unverified. Rule 30, DB9.
set -u -o pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
# shellcheck source=db-lib.sh
. "$ROOT/scripts/db-lib.sh"

# The two DB5 readings, confirmed by the person on 2026-12-21 (rule 30, DB5). Set one back to
# no and its checks report UNVERIFIED with what was observed, never PASS.
READING_SEQUENCES_CONFIRMED=yes # "ID counters: usable" read as USAGE on each sequence
READING_STRUCTURE_CONFIRMED=yes # "table structure: nothing" read as no CREATE on the schema

BLOG_TABLES="articles categories comments"
STORE_TABLES="cart_items carts coupons order_items orders payments product_variants products"

out "# verify-student-fence.sh" "started=$(date -u +%Y-%m-%dT%H:%M:%SZ)" "bash=$BASH_VERSION"
out "# evidence: grants-only (catalog and privilege functions; no operation attempted)"
db_load_url "$ROOT"
out "# connection: STUDENT_DATABASE_URL from $DB_URL_SOURCE (value not shown)"
db_connect_env

TABLES=$(db_table_array)
db_psql <<SQL
BEGIN READ ONLY;
SELECT 'F0', current_user = session_user, current_database(),
       to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
SELECT 'F1', rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls
FROM pg_roles WHERE rolname = current_user;
SELECT 'F2',
       CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qa_student')
            THEN pg_has_role(current_user, 'qa_student', 'MEMBER') END,
       CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qa_student')
            THEN pg_has_role(current_user, 'qa_student', 'USAGE') END;
SELECT 'F3', (SELECT count(*) FROM pg_class WHERE relowner = r.oid),
       (SELECT count(*) FROM pg_namespace WHERE nspowner = r.oid),
       (SELECT count(*) FROM pg_database WHERE datdba = r.oid)
FROM pg_roles r WHERE r.rolname = current_user;
SELECT 'F4',
       CASE WHEN to_regnamespace('public') IS NOT NULL THEN has_schema_privilege('public', 'USAGE') END,
       CASE WHEN to_regnamespace('public') IS NOT NULL THEN has_schema_privilege('public', 'CREATE') END,
       has_database_privilege(current_database(), 'CREATE');
SELECT 'F5', s.t, has_table_privilege(s.r, 'SELECT'), has_table_privilege(s.r, 'INSERT'),
       has_table_privilege(s.r, 'UPDATE'), has_table_privilege(s.r, 'DELETE'),
       has_table_privilege(s.r, 'TRUNCATE')
FROM (SELECT t, to_regclass(format('public.%I', t)) AS r FROM unnest($TABLES) AS t) s ORDER BY s.t;
SELECT 'F6', s.t, has_sequence_privilege(s.r, 'USAGE')
FROM (SELECT t, to_regclass(format('public.%I', t || '_id_seq')) AS r FROM unnest($TABLES) AS t) s ORDER BY s.t;
SELECT 'F7', s.t, pg_has_role(current_user, c.relowner, 'MEMBER')
FROM (SELECT t, to_regclass(format('public.%I', t)) AS r FROM unnest($TABLES) AS t) s
LEFT JOIN pg_class c ON c.oid = s.r ORDER BY s.t;
ROLLBACK;
SQL

# One expected-vs-observed line. $1 id, $2 check, $3 expected, $4 observed.
judge() {
  if [ "$4" = "$3" ]; then
    db_pass "$1" "$2" "expected=$3" "observed=$4" "source=DB5"
  elif [ "$4" = missing ]; then
    db_fail "$1" "$2" "expected=$3" "observed=missing" "class=object-missing"
  else
    db_fail "$1" "$2" "expected=$3" "observed=$4" "class=permission-mismatch"
  fi
}

# Identity: recorded, not judged. The role name is a login value and is not printed.
db_bool F0 "" 2
db_record F0 identity "current_user=session_user:$VAL"
db_record F0 database "observed=$(db_get F0 "" 3)" "observed_at=$(db_get F0 "" 4)"

# Elevated attributes (TC-DB-033).
db_bool F1 "" 2 && judge TC-DB-033 role.SUPERUSER f "$VAL"
db_bool F1 "" 3 && judge TC-DB-033 role.CREATEROLE f "$VAL"
db_bool F1 "" 4 && db_record TC-DB-033 role.CREATEDB "observed=$VAL" "note=not-in-matrix"
db_bool F1 "" 5 && db_record TC-DB-033 role.REPLICATION "observed=$VAL" "note=not-in-matrix"
db_bool F1 "" 6 && db_record TC-DB-033 role.BYPASSRLS "observed=$VAL" "note=not-in-matrix"

# Membership (TC-DB-034).
db_bool F2 "" 2 && judge TC-DB-034 member.qa_student t "$VAL"
db_bool F2 "" 3 && db_record TC-DB-034 member.qa_student.inherits "observed=$VAL"

# Ownership and structure (TC-DB-035).
db_int F3 "" 2 && judge TC-DB-035 owns.relations 0 "$VAL"
db_int F3 "" 3 && judge TC-DB-035 owns.schemas 0 "$VAL"
db_int F3 "" 4 && judge TC-DB-035 owns.databases 0 "$VAL"
db_bool F4 "" 3
if [ "$READING_STRUCTURE_CONFIRMED" = yes ]; then
  judge TC-DB-035 schema.public.CREATE f "$VAL"
else
  db_unverified TC-DB-035 schema.public.CREATE "expected=f" "observed=$VAL" "reason=DB5-reading-not-confirmed"
fi
db_bool F4 "" 2 && db_record TC-DB-035 schema.public.USAGE "observed=$VAL" "note=not-in-matrix"
db_bool F4 "" 4 && db_record TC-DB-035 database.CREATE "observed=$VAL" "note=not-in-matrix"

# Table grants. Fields 3..7: SELECT INSERT UPDATE DELETE TRUNCATE.
grants() { # $1 id for SELECT..DELETE, $2 id for TRUNCATE, $3 table, $4..$8 expected
  local id=$1 tid=$2 t=$3 i=3 op
  shift 3
  for op in SELECT INSERT UPDATE DELETE TRUNCATE; do
    db_bool F5 "$t" "$i"
    if [ "$op" = TRUNCATE ]; then judge "$tid" "$t.$op" "$1" "$VAL"; else judge "$id" "$t.$op" "$1" "$VAL"; fi
    i=$((i + 1))
    shift
  done
}
for t in $BLOG_TABLES; do grants TC-DB-036 TC-DB-036 "$t" t t t t f; done
for t in $STORE_TABLES; do grants TC-SDB-020 TC-SDB-021 "$t" t t t t f; done
grants TC-DB-037 TC-DB-037 users t t f f f

# Sequences (TC-DB-038).
for t in $DB_TABLES; do
  db_bool F6 "$t" 3
  if [ "$READING_SEQUENCES_CONFIRMED" = yes ]; then
    judge TC-DB-038 "${t}_id_seq.USAGE" t "$VAL"
  else
    db_unverified TC-DB-038 "${t}_id_seq.USAGE" "expected=t" "observed=$VAL" "reason=DB5-reading-not-confirmed"
  fi
done

# Guided extra check (TC-DB-032): ALTER or DROP needs ownership of the table, so the role
# must not own it or be a member of its owner. Grants-only: no ALTER is attempted.
for t in $DB_TABLES; do
  db_bool F7 "$t" 3 && judge TC-DB-032 "$t.ALTER-via-ownership" f "$VAL"
done

db_finish
