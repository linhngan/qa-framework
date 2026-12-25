# Shared helpers for the Week 3 T07 database scripts (rule 30, DB9). Sourced, never run.
# Bash 3.2 compatible: no associative arrays, mapfile or ${x,,}.
#
# Connection (rule 30, DB9, option A approved 2026-12-20): STUDENT_DATABASE_URL comes from
# the environment, or else from that one key in .env. It is split into the standard libpq
# variables (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE, PGSSLMODE), so it never appears
# on a command line. The URL and its parts are never printed; errors name the field only.

TAB=$(printf '\t')
DB_TABLES="articles cart_items carts categories comments coupons order_items orders payments product_variants products users"
DB_OUT=""
DB_ERRF=""
PASS_N=0
FAIL_N=0
DIFF_N=0
UNVERIFIED_N=0
RECORD_N=0

trap 'if [ -n "$DB_ERRF" ]; then rm -f "$DB_ERRF"; fi' EXIT

# One tab-separated output line.
out() {
  local IFS="$TAB"
  printf '%s\n' "$*"
}

db_summary() {
  out SUMMARY "pass=$PASS_N" "fail=$FAIL_N" "diff=$DIFF_N" "unverified=$UNVERIFIED_N" "record=$RECORD_N" "exit=$1"
}

# Stop now: 1 permission mismatch, 2 connection, 3 SQL or unreadable response, 4 configuration.
db_abort() {
  out ERROR "class=$2" "reason=$3"
  db_summary "$1"
  exit "$1"
}

# Exit at the end: a mismatch wins over an unverified check (rule 30, DB9).
db_finish() {
  local code=0
  if [ "$FAIL_N" -gt 0 ]; then
    code=1
  elif [ "$UNVERIFIED_N" -gt 0 ]; then
    code=5
  fi
  db_summary "$code"
  exit "$code"
}

db_pass() {
  out PASS "$@"
  PASS_N=$((PASS_N + 1))
}
db_fail() {
  out FAIL "$@"
  FAIL_N=$((FAIL_N + 1))
}
db_diff() {
  out DIFF "$@"
  DIFF_N=$((DIFF_N + 1))
}
db_unverified() {
  out UNVERIFIED "$@"
  UNVERIFIED_N=$((UNVERIFIED_N + 1))
}
db_record() {
  out RECORD "$@"
  RECORD_N=$((RECORD_N + 1))
}

# STUDENT_DATABASE_URL from the environment, else only that key from <root>/.env.
db_load_url() {
  local root=$1 line=""
  DB_URL=$(printf '%s' "${STUDENT_DATABASE_URL:-}" | tr -d '\r')
  DB_URL_SOURCE=environment
  if [ -z "$DB_URL" ]; then
    DB_URL_SOURCE=.env
    if [ -f "$root/.env" ]; then
      line=$(grep -m1 -E '^[[:space:]]*(export[[:space:]]+)?STUDENT_DATABASE_URL[[:space:]]*=' "$root/.env" 2>/dev/null) || line=""
      line=$(printf '%s' "$line" | tr -d '\r')
      line=${line#*=}
      line=${line#"${line%%[![:space:]]*}"}
      line=${line%"${line##*[![:space:]]}"}
      case $line in
        \"*\") line=${line#\"} && line=${line%\"} ;;
        \'*\') line=${line#\'} && line=${line%\'} ;;
      esac
      DB_URL=$line
    fi
  fi
  unset STUDENT_DATABASE_URL
  if [ -z "$DB_URL" ]; then
    db_abort 4 config "STUDENT_DATABASE_URL is not set in the environment or .env"
  fi
}

# Percent-decode $1 into DECODED. $2 names the field for error messages.
db_decode() {
  local s=$1
  if printf '%s' "$s" | grep -Eq '%([^0-9A-Fa-f]|[0-9A-Fa-f][^0-9A-Fa-f]|[0-9A-Fa-f]?$)'; then
    db_abort 4 config "invalid percent-encoding in the URL $2"
  fi
  if printf '%s' "$s" | grep -Eq '%[01][0-9A-Fa-f]|%7[Ff]'; then
    db_abort 4 config "control character in the URL $2"
  fi
  s=${s//\\/\\\\}
  s=${s//\%/\\x}
  printf -v DECODED '%b' "$s"
}

# Split DB_URL into libpq variables. Supported: postgresql:// or postgres://, one host,
# optional port, database, and the options sslmode, connect_timeout, application_name.
db_connect_env() {
  local url=$DB_URL rest query="" userinfo="" hostport db="" user="" pass="" has_pass=0
  local host port="" param key val sslmode="" ctimeout="" appname="" oldifs
  case $url in
    postgresql://* | postgres://*) ;;
    *) db_abort 4 config "STUDENT_DATABASE_URL does not start with postgresql://" ;;
  esac
  rest=${url#*://}
  case $rest in *'#'*) db_abort 4 config "the URL has a fragment (#), which is not supported" ;; esac
  case $rest in *\?*)
    query=${rest#*\?}
    rest=${rest%%\?*}
    ;;
  esac
  case $rest in *@*)
    userinfo=${rest%@*}
    rest=${rest##*@}
    ;;
  esac
  hostport=$rest
  case $rest in */*)
    db=${rest#*/}
    hostport=${rest%%/*}
    ;;
  esac
  if [ -n "$userinfo" ]; then
    case $userinfo in
      *:*)
        user=${userinfo%%:*}
        pass=${userinfo#*:}
        has_pass=1
        ;;
      *) user=$userinfo ;;
    esac
  fi
  case $hostport in \[*) db_abort 4 config "IPv6 host addresses are not supported" ;; esac
  case $hostport in *,*) db_abort 4 config "more than one host is not supported" ;; esac
  host=${hostport%%:*}
  case $hostport in *:*) port=${hostport#*:} ;; esac
  if [ -z "$host" ]; then
    db_abort 4 config "the URL has no host"
  fi
  case $port in *[!0-9]*) db_abort 4 config "the URL port is not a number" ;; esac
  case $db in */*) db_abort 4 config "the URL database name contains /" ;; esac

  if [ -n "$query" ]; then
    oldifs=$IFS
    IFS='&'
    set -f
    for param in $query; do
      key=${param%%=*}
      val=${param#*=}
      db_decode "$val" "option value"
      val=$DECODED
      case $key in
        sslmode)
          case $val in
            disable | allow | prefer | require | verify-ca | verify-full) sslmode=$val ;;
            *) db_abort 4 config "unsupported sslmode value" ;;
          esac
          ;;
        connect_timeout)
          case $val in '' | *[!0-9]*) db_abort 4 config "connect_timeout is not a number" ;; esac
          ctimeout=$val
          ;;
        application_name) appname=$val ;;
        *)
          case $key in
            *[!a-z_]* | '') db_abort 4 config "unsupported connection option" ;;
            *) db_abort 4 config "unsupported connection option: $key" ;;
          esac
          ;;
      esac
    done
    set +f
    IFS=$oldifs
  fi

  unset PGHOST PGHOSTADDR PGPORT PGUSER PGPASSWORD PGDATABASE PGSERVICE PGSERVICEFILE \
    PGSSLMODE PGREQUIRESSL PGCONNECT_TIMEOUT PGAPPNAME PGOPTIONS PGTARGETSESSIONATTRS
  db_decode "$host" host
  export PGHOST=$DECODED
  if [ -n "$port" ]; then export PGPORT=$port; fi
  if [ -n "$user" ]; then
    db_decode "$user" "user name"
    export PGUSER=$DECODED
  fi
  if [ "$has_pass" = 1 ]; then
    db_decode "$pass" password
    export PGPASSWORD=$DECODED
  fi
  if [ -n "$db" ]; then
    db_decode "$db" "database name"
    export PGDATABASE=$DECODED
  fi
  if [ -n "$sslmode" ]; then export PGSSLMODE=$sslmode; fi
  export PGCONNECT_TIMEOUT=${ctimeout:-10}
  export PGAPPNAME=${appname:-qa-framework-t07}
  # Every session is read-only and time-limited (rule 30, DB9).
  export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=30000'
  DB_URL=""
  DECODED=""
}

# A short reason from psql's error output. The output itself is never printed:
# it can name the host and the user.
db_reason() {
  local f=$1
  if grep -qi 'statement timeout' "$f"; then
    echo statement-timeout
  elif grep -qiE 'timeout expired|timed out' "$f"; then
    echo timeout
  elif grep -qiE 'password authentication failed|no password supplied|authentication failed' "$f"; then
    echo authentication-failed
  elif grep -qiE 'could not translate host name|nodename nor servname|name or service not known' "$f"; then
    echo host-not-found
  elif grep -qi 'connection refused' "$f"; then
    echo connection-refused
  elif grep -qi 'ssl' "$f"; then
    echo ssl-error
  elif grep -qi 'permission denied' "$f"; then
    echo permission-denied
  elif grep -qi 'read-only transaction' "$f"; then
    echo read-only-refused
  elif grep -qi 'syntax error' "$f"; then
    echo syntax-error
  elif grep -qi 'does not exist' "$f"; then
    echo object-missing
  else
    echo other
  fi
}

# Run the SQL on stdin in one read-only psql session; rows go to DB_OUT.
db_psql() {
  local rc reason
  if ! command -v psql >/dev/null 2>&1; then
    db_abort 4 config "psql is not on PATH"
  fi
  DB_ERRF=$(mktemp "${TMPDIR:-/tmp}/qa-db.XXXXXX") || db_abort 4 config "cannot create a temporary file"
  DB_OUT=$(psql -X -w -q -v ON_ERROR_STOP=1 -A -t -F "$TAB" -f - 2>"$DB_ERRF")
  rc=$?
  reason=$(db_reason "$DB_ERRF")
  rm -f "$DB_ERRF"
  DB_ERRF=""
  case $rc in
    0) ;;
    2) db_abort 2 connection "$reason" ;;
    3)
      if [ "$reason" = permission-denied ]; then
        db_abort 1 permission-mismatch "$reason"
      fi
      db_abort 3 sql "$reason"
      ;;
    *) db_abort 3 psql-error "psql exit $rc, $reason" ;;
  esac
}

# Field $3 of the single row tagged $1 (and keyed $2 in field 2, unless $2 is empty).
# Returns 1 when the row is missing or repeated.
db_get() {
  printf '%s\n' "$DB_OUT" | awk -F'\t' -v t="$1" -v k="$2" -v f="$3" \
    '$1 == t && (k == "" || $2 == k) { n++; v = $f } END { if (n != 1) exit 1; print v }'
}

# A boolean field into VAL: t, f or missing (NULL: the object does not exist). Anything else
# is an unreadable response. Sets VAL instead of printing, so db_abort stops the script.
db_bool() {
  local v
  v=$(db_get "$1" "$2" "$3") || db_abort 3 malformed-response "row $1 $2 is missing or repeated"
  case $v in
    t | f) VAL=$v ;;
    '') VAL=missing ;;
    *) db_abort 3 malformed-response "row $1 $2 field $3 is not a boolean" ;;
  esac
}

# A non-negative integer field into VAL.
db_int() {
  local v
  v=$(db_get "$1" "$2" "$3") || db_abort 3 malformed-response "row $1 $2 is missing or repeated"
  case $v in
    '' | *[!0-9]*) db_abort 3 malformed-response "row $1 $2 field $3 is not a count" ;;
    *) VAL=$v ;;
  esac
}

# ARRAY['articles', ...] for the approved tables.
db_table_array() {
  printf "ARRAY['%s']" "$(printf '%s' "$DB_TABLES" | sed "s/ /','/g")"
}
