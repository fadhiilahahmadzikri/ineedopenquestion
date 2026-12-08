#!/usr/bin/env bash
# Supabase backup: preflight -> dump -> verify -> zip -> encrypt -> upload -> verify -> retention -> stats -> drill.
set -Eeuo pipefail

PG_MAJOR="${PG_MAJOR:-17}"
MIN_DUMP_BYTES="${MIN_DUMP_BYTES:-10000}"
EXPECTED_TABLES="${EXPECTED_TABLES:-}"
RUN_DRILL="${RUN_DRILL:-false}"
PGBIN="/usr/lib/postgresql/${PG_MAJOR}/bin"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

OUT="out"
mkdir -p "$OUT"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE="supabase-${STAMP}"
FILE="${BASE}.zip.age"
STARTED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
START_EPOCH="$(date +%s)"

STAGE="init"
DB_SIZE=0; TABLE_COUNT=0; TOTAL_ROWS=0
DUMP_BYTES=0; ENC_BYTES=0; SHA256=""
DRIVE_BACKUP_BYTES=0; DRIVE_FREE=0
DRILL='null'
WARNINGS=""

ROWS_SQL="select coalesce(sum((xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', schemaname, tablename), false, true, '')))[1]::text::bigint), 0) from pg_tables where schemaname = 'public'"

warn() { WARNINGS="${WARNINGS:+$WARNINGS; }$1"; echo "::warning::$1"; }

write_result() {
  local status="$1" error="${2:-}"
  jq -n \
    --arg status "$status" --arg stage "$STAGE" --arg error "$error" --arg warnings "$WARNINGS" \
    --arg startedAt "$STARTED_AT" --arg finishedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --argjson duration "$(( $(date +%s) - START_EPOCH ))" \
    --arg file "$FILE" --arg sha "$SHA256" \
    --argjson dbSize "$DB_SIZE" \
    --argjson dump "$DUMP_BYTES" --argjson enc "$ENC_BYTES" \
    --argjson driveBytes "$DRIVE_BACKUP_BYTES" \
    --argjson driveFree "$DRIVE_FREE" --argjson drill "$DRILL" \
    '{status:$status, stage:$stage, error:$error, warnings:$warnings,
      startedAt:$startedAt, finishedAt:$finishedAt, durationSeconds:$duration,
      fileName:$file, sha256:$sha,
      dbSizeBytes:$dbSize, dumpBytes:$dump, encryptedBytes:$enc,
      driveBackupBytes:$driveBytes, driveFreeBytes:$driveFree, drill:$drill}' \
    > "$OUT/result.json"
}

fail() { trap - ERR; write_result failed "$1"; echo "::error::$1"; exit 1; }
trap 'rc=$?; write_result failed "command failed (exit ${rc}) during stage: ${STAGE}"' ERR

STAGE="config"
[ -n "${SUPABASE_DB_URL:-}" ] || fail "SUPABASE_DB_URL secret is not set in GitHub Environment 'backup'"
[ -n "${AGE_RECIPIENT:-}" ] || fail "AGE_RECIPIENT secret is not set in GitHub Environment 'backup'"
[ -n "${DRIVE_REMOTE:-}" ] || fail "DRIVE_REMOTE variable is not set"
[ -s "${RCLONE_CONFIG:-}" ] && grep -qE '^\[' "${RCLONE_CONFIG}" \
  || fail "RCLONE_CONF secret is empty or invalid in GitHub Environment 'backup'"

psql_src() { "$PGBIN/psql" "$SUPABASE_DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }

STAGE="preflight"
DB_SIZE="$(psql_src -c "select pg_database_size(current_database())")"
TABLE_COUNT="$(psql_src -c "select count(*) from pg_tables where schemaname = 'public'")"
TOTAL_ROWS="$(psql_src -c "$ROWS_SQL")"
echo "Preflight: db=${DB_SIZE} bytes, public tables=${TABLE_COUNT}, rows=${TOTAL_ROWS}"

STAGE="dump"
"$PGBIN/pg_dump" "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges --file "$OUT/$BASE.dump"
DUMP_BYTES="$(stat -c %s "$OUT/$BASE.dump")"
[ "$DUMP_BYTES" -ge "$MIN_DUMP_BYTES" ] || fail "dump is only ${DUMP_BYTES} bytes (minimum ${MIN_DUMP_BYTES})"

STAGE="verify-dump"
"$PGBIN/pg_restore" --list "$OUT/$BASE.dump" > "$OUT/toc.txt"
for t in $EXPECTED_TABLES; do
  grep -Eq "TABLE public ${t} " "$OUT/toc.txt" || fail "expected table public.${t} is missing from the dump"
done

STAGE="package"
zip -j -q -9 "$OUT/$BASE.zip" "$OUT/$BASE.dump"
zip -T -q "$OUT/$BASE.zip" > /dev/null || fail "zip integrity test failed"
age --recipient "$AGE_RECIPIENT" --output "$OUT/$FILE" "$OUT/$BASE.zip"
ENC_BYTES="$(stat -c %s "$OUT/$FILE")"
SHA256="$(sha256sum "$OUT/$FILE" | cut -d' ' -f1)"

STAGE="upload"
rclone mkdir "$DRIVE_REMOTE/daily"
rclone mkdir "$DRIVE_REMOTE/monthly"
rclone copyto "$OUT/$FILE" "$DRIVE_REMOTE/daily/$FILE" --retries 5 --low-level-retries 10
rclone check "$OUT" "$DRIVE_REMOTE/daily" --one-way --include "$FILE" \
  || fail "uploaded file does not match local sha/size"
if [ "$(date -u +%d)" = "01" ]; then
  rclone copyto "$DRIVE_REMOTE/daily/$FILE" "$DRIVE_REMOTE/monthly/$FILE"
fi

STAGE="retention"
rclone delete "$DRIVE_REMOTE/daily" --min-age 30d --drive-use-trash=false || warn "daily retention pruning failed"
rclone delete "$DRIVE_REMOTE/monthly" --min-age 366d --drive-use-trash=false || warn "monthly retention pruning failed"

STAGE="stats"
DRIVE_BACKUP_BYTES="$(rclone size "$DRIVE_REMOTE" --json | jq '.bytes // 0' || echo 0)"
about="$(rclone about "${DRIVE_REMOTE%%:*}:" --json 2>/dev/null || echo '{}')"
DRIVE_FREE="$(jq '.free // 0' <<<"$about")"

run_drill() {
  : "${DRILL_DB_URL:?DRILL_DB_URL is not set}"
  local log="$OUT/drill.log" tables rows ok
  "$PGBIN/psql" "$DRILL_DB_URL" -X -q -v ON_ERROR_STOP=1 -f "$SCRIPT_DIR/drill-bootstrap.sql" || return 1
  "$PGBIN/pg_restore" --schema=public --no-owner --no-privileges --dbname "$DRILL_DB_URL" "$OUT/$BASE.dump" > "$log" 2>&1 || true
  tables="$("$PGBIN/psql" "$DRILL_DB_URL" -X -At -c "select count(*) from pg_tables where schemaname = 'public'")" || return 1
  rows="$("$PGBIN/psql" "$DRILL_DB_URL" -X -At -c "$ROWS_SQL")" || return 1
  ok="$(awk -v t="$tables" -v et="$TABLE_COUNT" -v r="$rows" -v er="$TOTAL_ROWS" \
        'BEGIN { d = r - er; if (d < 0) d = -d; print (t == et && (d <= 100 || d <= 0.10 * er)) ? "true" : "false" }')"
  DRILL="$(jq -n --argjson passed "$ok" '{passed:$passed}')"
  [ "$ok" = "true" ]
}

if [ "$RUN_DRILL" = "true" ]; then
  STAGE="drill"
  if ! run_drill; then
    [ "$DRILL" = "null" ] && DRILL='{"passed":false}'
    warn "restore drill FAILED"
  fi
fi

STAGE="done"
rm -f "$OUT/$BASE.dump" "$OUT/$BASE.zip"
write_result success ""
echo "Backup OK: ${FILE} (${ENC_BYTES} bytes, sha256 ${SHA256})"
