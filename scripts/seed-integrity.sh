#!/bin/bash
# seed-integrity.sh: compare the shared database with the approved starting data, Week 3 T07.
# Read-only: table existence, row counts, article status counts, orphaned foreign keys, and
# the store facts (prices, sold-out variants, coupons) by the approved mapping. No personal
# columns and no users values. Expected values come only from the seed-facts block in
# vault/sources/database/starting-data.md; this script holds none of its own.
#
#   bash scripts/seed-integrity.sh
#
# A count that differs from a `drift` value is reported as DIFF (shared data, recorded with
# the time) and does not fail. An orphaned row or a differing `fixed` fact fails as a data
# mismatch; a fact rule that finds no row, or several, fails as identity-not-found.
# Exit: 0 all pass, 1 data mismatch,
# 2 connection failure, 3 SQL error or unreadable response, 4 configuration error, 5 a
# required check is unverified. Rule 30, DB9.
set -u -o pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
# shellcheck source=db-lib.sh
. "$ROOT/scripts/db-lib.sh"

FACTS_FILE="$ROOT/vault/sources/database/starting-data.md"
BLOG_TABLES="articles categories comments users"
# Foreign keys from the database map: child.column:parent:case ID.
FOREIGN_KEYS="articles.author_id:users:TC-DB-002 articles.category_id:categories:TC-DB-002
comments.article_id:articles:TC-DB-002 product_variants.product_id:products:TC-SDB-003
carts.user_id:users:TC-SDB-003 cart_items.cart_id:carts:TC-SDB-003
cart_items.variant_id:product_variants:TC-SDB-003 orders.user_id:users:TC-SDB-003
orders.cart_id:carts:TC-SDB-003 order_items.order_id:orders:TC-SDB-003
order_items.variant_id:product_variants:TC-SDB-003 payments.order_id:orders:TC-SDB-003"

out "# seed-integrity.sh" "started=$(date -u +%Y-%m-%dT%H:%M:%SZ)" "bash=$BASH_VERSION"
out "# baseline: vault/sources/database/starting-data.md (seed-facts block)"

# Read and validate the facts block before any connection.
if [ ! -f "$FACTS_FILE" ]; then
  db_abort 4 config "baseline file vault/sources/database/starting-data.md is missing"
fi
FACTS=$(awk '
  /^```seed-facts[[:space:]]*$/ { blocks++; inside = 1; next }
  inside && /^```/ { inside = 0; next }
  inside { print }
  END { print "#blocks\t" blocks + 0 "\t" inside + 0 }' "$FACTS_FILE")
META=$(printf '%s\n' "$FACTS" | tail -n 1)
FACTS=$(printf '%s\n' "$FACTS" | sed '$d')
if [ "$META" != "#blocks${TAB}1${TAB}0" ]; then
  db_abort 4 config "the baseline file needs exactly one closed seed-facts block"
fi
REQUIRED="count.articles.draft count.articles.published"
for t in $DB_TABLES; do REQUIRED="$REQUIRED count.$t"; done
# Counts are drift numbers; store facts are fixed, with the key forms in the note's mapping
# table. Words, labels and codes are lowercase letters and digits only, so they are safe to
# place in SQL literals.
BAD=$(printf '%s\n' "$FACTS" | awk -F'\t' -v req="$REQUIRED" '
  BEGIN { n = split(req, r, " "); for (i = 1; i <= n; i++) known[r[i]] = 1 }
  NF == 0 { next }
  NF != 3 || $1 !~ /^[a-z0-9_.]+$/ || $2 !~ /^([0-9]+|[a-z]+)$/ || ($3 != "drift" && $3 != "fixed") { print "malformed line " NR; exit }
  seen[$1]++ { print "repeated key " $1; exit }
  $1 in known { if ($3 != "drift" || $2 !~ /^[0-9]+$/) { print "count " $1 " must be a drift number"; exit } next }
  $1 ~ /^price\.[a-z]+$/ || $1 ~ /^soldout\.[a-z]+\.[a-z0-9]+$/ || $1 == "soldout.others" || $1 ~ /^coupon\.[a-z0-9]+\.(value|min_subtotal_cents)$/ {
    if ($3 != "fixed" || $2 !~ /^[0-9]+$/) { print "fact " $1 " must be a fixed number"; exit } next }
  $1 ~ /^coupon\.[a-z0-9]+\.kind$/ { if ($3 != "fixed" || ($2 != "percent" && $2 != "fixed")) { print "fact " $1 " must be fixed percent or fixed"; exit } next }
  $1 ~ /^coupon\.[a-z0-9]+\.(usable|expired)$/ { if ($3 != "fixed" || ($2 != "yes" && $2 != "no")) { print "fact " $1 " must be fixed yes or no"; exit } next }
  { print "unknown key " $1; exit }')
if [ -n "$BAD" ]; then
  db_abort 4 config "seed-facts block: $BAD"
fi
keys_matching() { # awk regex on the key: prints the matching keys
  printf '%s\n' "$FACTS" | awk -F'\t' -v re="$1" '$1 ~ re { print $1 }'
}
PRICE_WORDS=$(keys_matching '^price[.]' | sed 's/^price\.//')
SOLDOUT=$(keys_matching '^soldout[.][a-z]+[.]' | sed 's/^soldout\.//')
COUPON_CODES=$(keys_matching '^coupon[.]' | awk -F. '!seen[$2]++ { print $2 }')
PRODUCT_WORDS=$( (
  printf '%s\n' "$PRICE_WORDS"
  printf '%s\n' "$SOLDOUT" | sed 's/\..*//'
) | sed '/^$/d' | sort -u)
sql_list() { # newline-separated words -> ARRAY['a','b']
  printf "ARRAY['%s']" "$(printf '%s\n' "$1" | sed '/^$/d' | paste -sd, - | sed "s/,/','/g")"
}
# Whole-word, case-insensitive match pattern for a product word, as an E'' literal so the
# backslashes do not depend on standard_conforming_strings.
word_re() { printf '%s' "E'\\\\m$1\\\\M'"; }
# A signed integer field into VAL (stock can be below 0).
db_sint() {
  local v
  v=$(db_get "$1" "$2" "$3") || db_abort 3 malformed-response "row $1 $2 is missing or repeated"
  case $v in
    '' | - | *[!0-9-]* | ?*-*) db_abort 3 malformed-response "row $1 $2 field $3 is not a number" ;;
    *) VAL=$v ;;
  esac
}

# fact KEY: sets EXPECTED and KIND, or returns 1 when the key is absent.
fact() {
  local line
  line=$(printf '%s\n' "$FACTS" | awk -F'\t' -v k="$1" '$1 == k { print $2 "\t" $3 }')
  [ -n "$line" ] || return 1
  EXPECTED=${line%%"$TAB"*}
  KIND=${line#*"$TAB"}
}

db_load_url "$ROOT"
out "# connection: STUDENT_DATABASE_URL from $DB_URL_SOURCE (value not shown)"
db_connect_env

TABLES=$(db_table_array)
db_psql <<SQL
BEGIN READ ONLY;
SELECT 'S0', t, to_regclass(format('public.%I', t)) IS NOT NULL FROM unnest($TABLES) AS t ORDER BY t;
SELECT 'T0', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
ROLLBACK;
SQL

case_of() { # case ID for a table's count
  case " $BLOG_TABLES " in *" $1 "*) echo TC-DB-001 ;; *) echo TC-SDB-001 ;; esac
}

PRESENT=" "
for t in $DB_TABLES; do
  db_bool S0 "$t" 3
  if [ "$VAL" = t ]; then
    PRESENT="$PRESENT$t "
  else
    db_fail "$(case_of "$t")" "table.$t" "expected=present" "observed=absent" "class=data-mismatch"
  fi
done
present() { case $PRESENT in *" $1 "*) return 0 ;; *) return 1 ;; esac; }

# Second query: only tables that exist, so a missing table is a finding, not an SQL error.
SQL_TEXT="BEGIN READ ONLY;"
SEP=""
PART=""
for t in $DB_TABLES; do
  if present "$t"; then
    PART="$PART$SEP SELECT 'S1', '$t', count(*) FROM public.$t"
    SEP=" UNION ALL"
  fi
done
[ -n "$PART" ] && SQL_TEXT="$SQL_TEXT$PART;"
if present articles; then
  SQL_TEXT="$SQL_TEXT SELECT 'S2', v.st, (SELECT count(*) FROM public.articles a WHERE a.status = v.st) FROM unnest(ARRAY['draft','published']) AS v(st);"
  SQL_TEXT="$SQL_TEXT SELECT 'S2other', count(*) FROM public.articles WHERE status NOT IN ('draft','published');"
fi
SEP=""
PART=""
for fk in $FOREIGN_KEYS; do
  child=${fk%%.*}
  rest=${fk#*.}
  col=${rest%%:*}
  rest=${rest#*:}
  parent=${rest%%:*}
  if present "$child" && present "$parent"; then
    PART="$PART$SEP SELECT 'S3', '$child.$col', count(*) FROM public.$child c WHERE c.$col IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.$parent p WHERE p.id = c.$col)"
    SEP=" UNION ALL"
  fi
done
[ -n "$PART" ] && SQL_TEXT="$SQL_TEXT$PART;"
# Store facts (TC-SDB-002), by the approved mapping in the note. Names, labels and codes are
# used only to find the row; the query returns counts and the checked values.
if present products && [ -n "$PRODUCT_WORDS" ]; then
  SQL_TEXT="$SQL_TEXT SELECT 'S4', w, count(p.id), min(p.price_cents) FROM unnest($(sql_list "$PRODUCT_WORDS")) AS w LEFT JOIN public.products p ON p.name ~* (E'\\\\m' || w || E'\\\\M') GROUP BY w;"
fi
if present products && present product_variants && [ -n "$SOLDOUT" ]; then
  EXCLUDE=""
  for e in $SOLDOUT; do
    w=${e%%.*}
    sel=${e#*.}
    if [ "$sel" = all ]; then
      SQL_TEXT="$SQL_TEXT SELECT 'S5', '$e', count(v.id), count(v.id) FILTER (WHERE v.stock > 0) FROM public.products p JOIN public.product_variants v ON v.product_id = p.id WHERE p.name ~* $(word_re "$w");"
      cond="(p.name ~* $(word_re "$w"))"
    else
      SQL_TEXT="$SQL_TEXT SELECT 'S5', '$e', count(v.id), coalesce(min(v.stock), 0) FROM public.products p JOIN public.product_variants v ON v.product_id = p.id WHERE p.name ~* $(word_re "$w") AND lower(v.label) = '$sel';"
      cond="(p.name ~* $(word_re "$w") AND lower(v.label) = '$sel')"
    fi
    if [ -n "$EXCLUDE" ]; then EXCLUDE="$EXCLUDE OR $cond"; else EXCLUDE=$cond; fi
  done
  if fact soldout.others; then
    SQL_TEXT="$SQL_TEXT SELECT 'S5', 'others', count(*), count(*) FILTER (WHERE v.stock <= 0) FROM public.product_variants v JOIN public.products p ON p.id = v.product_id WHERE NOT ($EXCLUDE);"
  fi
fi
if present coupons && [ -n "$COUPON_CODES" ]; then
  SQL_TEXT="$SQL_TEXT SELECT 'S6', w, count(c.id), coalesce(min(c.kind), ''), coalesce(min(c.value), 0), coalesce(min(c.min_subtotal_cents), 0), coalesce(bool_and(c.active), false), coalesce(bool_and(c.expires_at IS NOT NULL AND c.expires_at < now()), false), coalesce(bool_and(c.active AND (c.expires_at IS NULL OR c.expires_at > now())), false) FROM unnest($(sql_list "$COUPON_CODES")) AS w LEFT JOIN public.coupons c ON lower(c.code) = w GROUP BY w;"
fi
SQL_TEXT="$SQL_TEXT SELECT 'T1', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"'); ROLLBACK;"
db_psql <<SQL
$SQL_TEXT
SQL
AT=$(db_get T1 "" 2)
out "# counted_at=$AT"

# Compare with a drift value: equal PASS, different DIFF (recorded, never repaired).
compare() { # $1 id, $2 fact key, $3 observed
  if ! fact "$2"; then
    db_unverified "$1" "$2" "expected=none" "observed=$3" "reason=no-baseline-value"
  elif [ "$3" = "$EXPECTED" ]; then
    db_pass "$1" "$2" "expected=$EXPECTED" "observed=$3" "kind=$KIND"
  else
    db_diff "$1" "$2" "expected=$EXPECTED" "observed=$3" "kind=$KIND" "class=data-drift" "at=$AT"
  fi
}

for t in $DB_TABLES; do
  if present "$t"; then
    db_int S1 "$t" 3
    compare "$(case_of "$t")" "count.$t" "$VAL"
  else
    db_unverified "$(case_of "$t")" "count.$t" "reason=table-absent"
  fi
done
if present articles; then
  db_int S2 published 3 && compare TC-DB-001 count.articles.published "$VAL"
  db_int S2 draft 3 && compare TC-DB-001 count.articles.draft "$VAL"
  db_int S2other "" 2 && db_record TC-DB-001 count.articles.other-status "observed=$VAL"
else
  db_unverified TC-DB-001 count.articles.published "reason=table-absent"
  db_unverified TC-DB-001 count.articles.draft "reason=table-absent"
fi

# Orphaned rows: expected 0 by the case definitions (TC-DB-002, TC-SDB-003).
for fk in $FOREIGN_KEYS; do
  child=${fk%%.*}
  rest=${fk#*.}
  col=${rest%%:*}
  rest=${rest#*:}
  parent=${rest%%:*}
  id=${rest#*:}
  if present "$child" && present "$parent"; then
    db_int S3 "$child.$col" 3
    if [ "$VAL" = 0 ]; then
      db_pass "$id" "orphans.$child.$col" "expected=0" "observed=0"
    else
      db_fail "$id" "orphans.$child.$col" "expected=0" "observed=$VAL" "class=data-mismatch" "at=$AT"
    fi
  else
    db_unverified "$id" "orphans.$child.$col" "reason=table-absent"
  fi
done

# Store facts (TC-SDB-002). A fixed fact that differs fails as a data mismatch: the store
# tables are shared and another user may have changed it; it is reported, never repaired.
# A rule that finds no row or several rows fails as identity-not-found: the mapping, not the
# data, is then in question.
judge_fact() { # $1 key, $2 observed, $3 optional measure
  local extra="kind=fixed"
  [ -n "${3:-}" ] && extra="measure=$3"
  fact "$1"
  if [ "$2" = "$EXPECTED" ]; then
    db_pass TC-SDB-002 "$1" "expected=$EXPECTED" "observed=$2" "$extra"
  else
    db_fail TC-SDB-002 "$1" "expected=$EXPECTED" "observed=$2" "$extra" "class=data-mismatch" "note=shared-store-tables" "at=$AT"
  fi
}
not_found() { # $1 check, $2 expected, $3 observed
  db_fail TC-SDB-002 "$1" "expected=$2" "observed=$3" "class=identity-not-found"
}

IDENTIFIED=" "
identified() { case $IDENTIFIED in *" $1 "*) return 0 ;; *) return 1 ;; esac; }
if [ -z "$PRICE_WORDS" ]; then
  db_unverified TC-SDB-002 facts.product-prices "reason=no-baseline-value"
fi
if present products; then
  for w in $PRODUCT_WORDS; do
    db_int S4 "$w" 3
    n=$VAL
    if [ "$n" = 1 ]; then IDENTIFIED="$IDENTIFIED$w "; fi
    if fact "price.$w"; then
      if [ "$n" = 1 ]; then
        db_int S4 "$w" 4
        judge_fact "price.$w" "$VAL"
      else
        not_found "price.$w" "matches:1" "matches:$n"
      fi
    elif [ "$n" != 1 ]; then
      not_found "product.$w" "matches:1" "matches:$n"
    fi
  done
else
  for w in $PRICE_WORDS; do db_unverified TC-SDB-002 "price.$w" "reason=table-absent"; done
fi

if [ -z "$SOLDOUT" ] && ! fact soldout.others; then
  db_unverified TC-SDB-002 facts.sold-out-variants "reason=no-baseline-value"
fi
ALL_FOUND=yes
for e in $SOLDOUT; do
  w=${e%%.*}
  sel=${e#*.}
  if ! present products || ! present product_variants; then
    db_unverified TC-SDB-002 "soldout.$e" "reason=table-absent"
    ALL_FOUND=no
    continue
  fi
  if ! identified "$w"; then
    db_unverified TC-SDB-002 "soldout.$e" "reason=product-not-identified"
    ALL_FOUND=no
    continue
  fi
  db_int S5 "$e" 3
  n=$VAL
  db_sint S5 "$e" 4
  if [ "$sel" = all ]; then
    if [ "$n" = 0 ]; then
      not_found "soldout.$e" "variants:1+" "variants:0"
      ALL_FOUND=no
    else
      judge_fact "soldout.$e" "$VAL" in-stock-variants-of-$n
    fi
  elif [ "$n" != 1 ]; then
    not_found "soldout.$e" "matches:1" "matches:$n"
    ALL_FOUND=no
  else
    judge_fact "soldout.$e" "$VAL" stock
  fi
done
if fact soldout.others; then
  if ! present products || ! present product_variants; then
    db_unverified TC-SDB-002 soldout.others "reason=table-absent"
  elif [ "$ALL_FOUND" = yes ]; then
    db_int S5 others 3
    n=$VAL
    db_int S5 others 4
    judge_fact soldout.others "$VAL" "sold-out-of-$n-other-variants"
  else
    db_unverified TC-SDB-002 soldout.others "reason=sold-out-items-not-identified"
  fi
fi

if [ -z "$COUPON_CODES" ]; then
  db_unverified TC-SDB-002 facts.coupons "reason=no-baseline-value"
fi
for c in $COUPON_CODES; do
  if ! present coupons; then
    db_unverified TC-SDB-002 "coupon.$c" "reason=table-absent"
    continue
  fi
  db_int S6 "$c" 3
  if [ "$VAL" != 1 ]; then
    not_found "coupon.$c" "matches:1" "matches:$VAL"
    continue
  fi
  for field in kind value min_subtotal_cents active expired usable; do
    case $field in
      kind)
        v=$(db_get S6 "$c" 4)
        case $v in '' | *[!a-z]*) db_abort 3 malformed-response "row S6 $c field 4 is not a kind" ;; esac
        ;;
      value | min_subtotal_cents)
        if [ "$field" = value ]; then db_sint S6 "$c" 5; else db_sint S6 "$c" 6; fi
        v=$VAL
        ;;
      *)
        case $field in active) i=7 ;; expired) i=8 ;; *) i=9 ;; esac
        db_bool S6 "$c" "$i"
        case $VAL in t) v=yes ;; f) v=no ;; *) db_abort 3 malformed-response "row S6 $c field $i is empty" ;; esac
        ;;
    esac
    if fact "coupon.$c.$field"; then
      judge_fact "coupon.$c.$field" "$v"
    elif [ "$field" != expired ] && [ "$field" != usable ]; then
      db_record TC-SDB-002 "coupon.$c.$field" "observed=$v" "note=not-in-baseline"
    fi
  done
done

db_finish
