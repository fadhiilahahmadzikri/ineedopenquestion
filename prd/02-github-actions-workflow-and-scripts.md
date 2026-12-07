# GitHub Actions Workflow & Scripts: Supabase → Encrypted Zip → Google Drive

Everything you commit to the private repo `db-backup-ops`. Read `01-backup-architecture-and-provisioning.md` first for the why.

## 1. Repository layout

```
db-backup-ops/
├── .github/
│   └── workflows/
│       └── backup.yml
├── scripts/
│   ├── backup.sh
│   ├── report.sh
│   └── drill-bootstrap.sql
└── .gitignore
```

`.gitignore`:

```
out/
*.dump
*.zip
*.age
rclone.conf
age-key.txt
```

---

## 2. One-time setup commands (on your laptop)

### 2.1 Encryption keys (age)

```bash
# Install: macOS `brew install age` · Debian/Ubuntu `sudo apt install age` · Windows `scoop install age`
age-keygen -o age-key.txt
# Output includes a line: "Public key: age1xxxxxxxx..."
```

- The **public key** (`age1…`) becomes the `AGE_RECIPIENT` secret.
- `age-key.txt` is the **private key**. Put it in your password manager and keep one offline copy. Never commit it.

### 2.2 Google OAuth client

1. Google Cloud Console → create a project → **APIs & Services → Library** → enable **Google Drive API**.
2. **OAuth consent screen**: user type **External**, fill app name and your email, add scope `.../auth/drive.file`, add yourself as a test user.
3. Click **Publish app** so the status is **In production**. If you skip this, refresh tokens expire after about 7 days.
4. **Credentials → Create credentials → OAuth client ID → Desktop app**. Copy the client ID and secret.

### 2.3 rclone remote

```bash
rclone config
# n) New remote
# name>              gdrive
# Storage>           drive            (Google Drive)
# client_id>         <paste from Google Cloud>
# client_secret>     <paste from Google Cloud>
# scope>             3                (drive.file: access to files created by rclone only)
# service_account_file>  (leave empty)
# Edit advanced config?  n
# Use web browser to automatically authenticate?  y  (log in, accept the "unverified app" warning)
# Configure as Shared Drive?  n
# y) Yes this is OK

rclone config file     # prints the path of rclone.conf
```

### 2.4 Store secrets with the GitHub CLI

```bash
gh auth login
gh api -X PUT repos/:owner/:repo/environments/backup      # create the Environment if it does not exist yet

gh secret set RCLONE_CONF           --env backup < "$(rclone config file | tail -n1)"
gh secret set AGE_RECIPIENT         --env backup             # paste age1...
gh secret set SUPABASE_DB_URL       --env backup             # paste Session pooler URL
gh secret set BACKUP_REPORT_SECRET  --env backup < <(openssl rand -hex 32)
gh variable set DASHBOARD_URL       --env backup --body "https://your-dashboard.vercel.app"
# optional
gh secret set HEALTHCHECK_URL       --env backup
```

Use the **same** `BACKUP_REPORT_SECRET` value in Vercel. To print it for copying: re-generate it with `openssl rand -hex 32`, then set it in both places.

Restrict the Environment to the `main` branch: **Settings → Environments → backup → Deployment branches and tags → Selected branches → main**.

---

## 3. `.github/workflows/backup.yml`

```yaml
name: supabase-backup

on:
  schedule:
    # 19:17 UTC = 02:17 WIB. Avoids the busy top of the hour, when scheduled runs get delayed most.
    - cron: "17 19 * * *"
  workflow_dispatch:
    inputs:
      drill:
        description: "Also run the restore drill"
        type: boolean
        default: false

permissions:
  contents: read

concurrency:
  group: supabase-backup
  cancel-in-progress: false

env:
  PG_MAJOR: "17"                    # must be >= your Supabase Postgres major version
  RCLONE_VERSION: "v1.68.2"         # pinned; bump deliberately
  DRIVE_REMOTE: "gdrive:supabase-backups"
  EXPECTED_TABLES: "profiles orders"   # EDIT: space-separated public tables that must exist in every dump
  MIN_DUMP_BYTES: "20000"           # a dump smaller than this is treated as a failure

jobs:
  backup:
    runs-on: ubuntu-24.04
    timeout-minutes: 30
    environment: backup

    # Throwaway Postgres used only by the restore drill
    services:
      drill-db:
        image: postgres:17          # use pgvector/pgvector:pg17 if you use the vector extension
        env:
          POSTGRES_PASSWORD: drill
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 10

    steps:
      - uses: actions/checkout@v4

      - name: Decide whether to run the restore drill
        run: |
          if [ "${{ inputs.drill }}" = "true" ] || [ "$(date -u +%u)" = "7" ]; then
            echo "RUN_DRILL=true" >> "$GITHUB_ENV"
          else
            echo "RUN_DRILL=false" >> "$GITHUB_ENV"
          fi

      - name: Install tools
        run: |
          sudo apt-get update -qq
          sudo apt-get install -y -qq postgresql-common
          sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
          sudo apt-get install -y -qq "postgresql-client-${PG_MAJOR}" age zip unzip jq
          curl -fsSL -o rclone.zip "https://downloads.rclone.org/${RCLONE_VERSION}/rclone-${RCLONE_VERSION}-linux-amd64.zip"
          unzip -q rclone.zip
          sudo install -m 0755 rclone-*-linux-amd64/rclone /usr/local/bin/rclone
          rm -rf rclone.zip rclone-*-linux-amd64

      - name: Configure rclone
        env:
          RCLONE_CONF: ${{ secrets.RCLONE_CONF }}
        run: |
          mkdir -p "$RUNNER_TEMP/rclone"
          printf '%s\n' "$RCLONE_CONF" > "$RUNNER_TEMP/rclone/rclone.conf"
          chmod 600 "$RUNNER_TEMP/rclone/rclone.conf"
          echo "RCLONE_CONFIG=$RUNNER_TEMP/rclone/rclone.conf" >> "$GITHUB_ENV"

      - name: Backup
        env:
          SUPABASE_DB_URL: ${{ secrets.SUPABASE_DB_URL }}
          AGE_RECIPIENT: ${{ secrets.AGE_RECIPIENT }}
          DRILL_DB_URL: postgresql://postgres:drill@localhost:5432/postgres
        run: bash scripts/backup.sh

      - name: Report to dashboard
        if: always()
        env:
          DASHBOARD_URL: ${{ vars.DASHBOARD_URL }}
          REPORT_SECRET: ${{ secrets.BACKUP_REPORT_SECRET }}
          HEALTHCHECK_URL: ${{ secrets.HEALTHCHECK_URL }}
          JOB_STATUS: ${{ job.status }}
        run: bash scripts/report.sh

      - name: Cleanup
        if: always()
        run: rm -rf out "$RUNNER_TEMP/rclone"
```

---

## 4. `scripts/backup.sh`

```bash
#!/usr/bin/env bash
# Supabase backup: preflight -> dump -> verify -> zip -> encrypt -> upload -> verify -> retention -> stats -> drill.
# Writes out/result.json whatever happens. Never prints secrets. Do not add `set -x`.
set -Eeuo pipefail

: "${SUPABASE_DB_URL:?SUPABASE_DB_URL is not set}"
: "${AGE_RECIPIENT:?AGE_RECIPIENT is not set}"
: "${DRIVE_REMOTE:?DRIVE_REMOTE is not set}"
PG_MAJOR="${PG_MAJOR:-17}"
MIN_DUMP_BYTES="${MIN_DUMP_BYTES:-20000}"
EXPECTED_TABLES="${EXPECTED_TABLES:-}"
RUN_DRILL="${RUN_DRILL:-false}"
PGBIN="/usr/lib/postgresql/${PG_MAJOR}/bin"

OUT="out"
mkdir -p "$OUT"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE="supabase-${STAMP}"
FILE="${BASE}.zip.age"
STARTED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
START_EPOCH="$(date +%s)"

STAGE="init"
DB_SIZE=0; TABLE_COUNT=0; TOTAL_ROWS=0; TOP_TABLES='[]'
DUMP_BYTES=0; ZIP_BYTES=0; ENC_BYTES=0; SHA256=""
DRIVE_BACKUP_BYTES=0; DRIVE_DAILY=0; DRIVE_MONTHLY=0; DRIVE_FREE=0; DRIVE_TOTAL=0
DRILL='null'
WARNINGS=""

# Exact row count of every table in the public schema (fine for small/medium databases)
ROWS_SQL="select coalesce(sum((xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', schemaname, tablename), false, true, '')))[1]::text::bigint), 0) from pg_tables where schemaname = 'public'"

warn() { WARNINGS="${WARNINGS:+$WARNINGS; }$1"; echo "::warning::$1"; }

write_result() {
  local status="$1" error="${2:-}"
  jq -n \
    --arg status "$status" --arg stage "$STAGE" --arg error "$error" --arg warnings "$WARNINGS" \
    --arg startedAt "$STARTED_AT" --arg finishedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --argjson duration "$(( $(date +%s) - START_EPOCH ))" \
    --arg file "$FILE" --arg sha "$SHA256" \
    --argjson dbSize "$DB_SIZE" --argjson tables "$TABLE_COUNT" --argjson rows "$TOTAL_ROWS" --argjson top "$TOP_TABLES" \
    --argjson dump "$DUMP_BYTES" --argjson zip "$ZIP_BYTES" --argjson enc "$ENC_BYTES" \
    --argjson driveBytes "$DRIVE_BACKUP_BYTES" --argjson driveDaily "$DRIVE_DAILY" --argjson driveMonthly "$DRIVE_MONTHLY" \
    --argjson driveFree "$DRIVE_FREE" --argjson driveTotal "$DRIVE_TOTAL" --argjson drill "$DRILL" \
    '{status:$status, stage:$stage, error:$error, warnings:$warnings,
      startedAt:$startedAt, finishedAt:$finishedAt, durationSeconds:$duration,
      fileName:$file, sha256:$sha,
      dbSizeBytes:$dbSize, tableCount:$tables, totalRows:$rows, topTables:$top,
      dumpBytes:$dump, zipBytes:$zip, encryptedBytes:$enc,
      driveBackupBytes:$driveBytes, driveDailyCount:$driveDaily, driveMonthlyCount:$driveMonthly,
      driveFreeBytes:$driveFree, driveTotalBytes:$driveTotal, drill:$drill}' \
    > "$OUT/result.json"
}

fail() { trap - ERR; write_result failed "$1"; echo "::error::$1"; exit 1; }
trap 'rc=$?; write_result failed "command failed (exit ${rc}) during stage: ${STAGE}"' ERR

psql_src() { "$PGBIN/psql" "$SUPABASE_DB_URL" -X -At -v ON_ERROR_STOP=1 "$@"; }

# ---------------------------------------------------------------- 1. preflight
STAGE="preflight"
DB_SIZE="$(psql_src -c "select pg_database_size(current_database())")"
TABLE_COUNT="$(psql_src -c "select count(*) from pg_tables where schemaname = 'public'")"
TOTAL_ROWS="$(psql_src -c "$ROWS_SQL")"
TOP_TABLES="$(psql_src -c "select coalesce(json_agg(t), '[]'::json) from (select relname as name, n_live_tup as rows from pg_stat_user_tables where schemaname = 'public' order by n_live_tup desc limit 10) t")"
echo "Preflight: db=${DB_SIZE} bytes, public tables=${TABLE_COUNT}, rows=${TOTAL_ROWS}"

# ---------------------------------------------------------------- 2. dump
STAGE="dump"
"$PGBIN/pg_dump" "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges --file "$OUT/$BASE.dump"
DUMP_BYTES="$(stat -c %s "$OUT/$BASE.dump")"
[ "$DUMP_BYTES" -ge "$MIN_DUMP_BYTES" ] || fail "dump is only ${DUMP_BYTES} bytes (minimum ${MIN_DUMP_BYTES})"

# ---------------------------------------------------------------- 3. verify dump
STAGE="verify-dump"
"$PGBIN/pg_restore" --list "$OUT/$BASE.dump" > "$OUT/toc.txt"
for t in $EXPECTED_TABLES; do
  grep -Eq "TABLE public ${t} " "$OUT/toc.txt"      || fail "expected table public.${t} is missing from the dump"
  grep -Eq "TABLE DATA public ${t} " "$OUT/toc.txt" || fail "no data section for public.${t} in the dump"
done

# ---------------------------------------------------------------- 4. package + encrypt
STAGE="package"
zip -j -q -9 "$OUT/$BASE.zip" "$OUT/$BASE.dump"
zip -T -q "$OUT/$BASE.zip" > /dev/null || fail "zip integrity test failed"
ZIP_BYTES="$(stat -c %s "$OUT/$BASE.zip")"
age --recipient "$AGE_RECIPIENT" --output "$OUT/$FILE" "$OUT/$BASE.zip"
ENC_BYTES="$(stat -c %s "$OUT/$FILE")"
SHA256="$(sha256sum "$OUT/$FILE" | cut -d' ' -f1)"

# ---------------------------------------------------------------- 5. upload + verify
STAGE="upload"
rclone mkdir "$DRIVE_REMOTE/daily"
rclone mkdir "$DRIVE_REMOTE/monthly"
rclone copyto "$OUT/$FILE" "$DRIVE_REMOTE/daily/$FILE" --retries 5 --low-level-retries 10
rclone check "$OUT" "$DRIVE_REMOTE/daily" --one-way --include "$FILE" \
  || fail "uploaded file does not match the local file (hash check failed)"
if [ "$(date -u +%d)" = "01" ]; then
  rclone copyto "$DRIVE_REMOTE/daily/$FILE" "$DRIVE_REMOTE/monthly/$FILE"
fi

# ---------------------------------------------------------------- 6. retention (never fatal)
STAGE="retention"
rclone delete "$DRIVE_REMOTE/daily"   --min-age 30d  --drive-use-trash=false || warn "daily retention pruning failed"
rclone delete "$DRIVE_REMOTE/monthly" --min-age 366d --drive-use-trash=false || warn "monthly retention pruning failed"

# ---------------------------------------------------------------- 7. drive stats (never fatal)
collect_stats() {
  DRIVE_DAILY="$(rclone lsf "$DRIVE_REMOTE/daily"   --files-only | wc -l | tr -d ' ' || echo 0)"
  DRIVE_MONTHLY="$(rclone lsf "$DRIVE_REMOTE/monthly" --files-only | wc -l | tr -d ' ' || echo 0)"
  DRIVE_BACKUP_BYTES="$(rclone size "$DRIVE_REMOTE" --json | jq '.bytes // 0' || echo 0)"
  local about
  about="$(rclone about "${DRIVE_REMOTE%%:*}:" --json 2>/dev/null || echo '{}')"
  DRIVE_FREE="$(jq '.free // 0' <<<"$about")"
  DRIVE_TOTAL="$(jq '.total // 0' <<<"$about")"
}
STAGE="stats"
collect_stats || warn "could not collect Drive statistics"

# ---------------------------------------------------------------- 8. restore drill (never fatal)
run_drill() {
  : "${DRILL_DB_URL:?DRILL_DB_URL is not set}"
  local log="$OUT/drill.log" tables rows errs ok
  "$PGBIN/psql" "$DRILL_DB_URL" -X -q -v ON_ERROR_STOP=1 -f scripts/drill-bootstrap.sql || return 1
  # Errors from FKs/policies that reference Supabase-managed objects are expected; tables and data are what we verify.
  "$PGBIN/pg_restore" --schema=public --no-owner --no-privileges --dbname "$DRILL_DB_URL" "$OUT/$BASE.dump" > "$log" 2>&1 || true
  tables="$("$PGBIN/psql" "$DRILL_DB_URL" -X -At -c "select count(*) from pg_tables where schemaname = 'public'")" || return 1
  rows="$("$PGBIN/psql" "$DRILL_DB_URL" -X -At -c "$ROWS_SQL")" || return 1
  errs="$(grep -c '^pg_restore: error' "$log" || true)"
  # Pass if the table count matches and rows are within 10% (or 100 rows) of the source at preflight
  ok="$(awk -v t="$tables" -v et="$TABLE_COUNT" -v r="$rows" -v er="$TOTAL_ROWS" \
        'BEGIN { d = r - er; if (d < 0) d = -d; print (t == et && (d <= 100 || d <= 0.10 * er)) ? "true" : "false" }')"
  DRILL="$(jq -n --argjson passed "$ok" --argjson te "$TABLE_COUNT" --argjson tr "$tables" \
                 --argjson re "$TOTAL_ROWS" --argjson rr "$rows" --argjson errs "$errs" \
           '{ran:true, passed:$passed, tablesExpected:$te, tablesRestored:$tr, rowsExpected:$re, rowsRestored:$rr, errorLines:$errs}')"
  [ "$ok" = "true" ]
}

if [ "$RUN_DRILL" = "true" ]; then
  STAGE="drill"
  if ! run_drill; then
    [ "$DRILL" = "null" ] && DRILL='{"ran":true,"passed":false,"tablesExpected":0,"tablesRestored":0,"rowsExpected":0,"rowsRestored":0,"errorLines":0}'
    warn "restore drill FAILED: the backup was uploaded, but a test restore did not match the source"
  fi
fi

# ---------------------------------------------------------------- 9. finish
STAGE="done"
rm -f "$OUT/$BASE.dump" "$OUT/$BASE.zip"
write_result success ""
echo "Backup OK: ${FILE} (${ENC_BYTES} bytes, sha256 ${SHA256})"
```

---

## 5. `scripts/report.sh`

```bash
#!/usr/bin/env bash
# Sends the run result to the dashboard (HMAC-signed) and pings an optional heartbeat.
# Runs in an `if: always()` step. A failure to report must not fail the job.
set -uo pipefail

: "${DASHBOARD_URL:?DASHBOARD_URL is not set}"
: "${REPORT_SECRET:?REPORT_SECRET is not set}"
RESULT="out/result.json"
JOB_STATUS="${JOB_STATUS:-unknown}"

# The backup script writes result.json even on failure. If it is missing, the job died earlier
# (install step, timeout, cancellation), so synthesise a failure record.
if [ ! -f "$RESULT" ]; then
  mkdir -p out
  now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  jq -n --arg now "$now" --arg js "$JOB_STATUS" \
    '{status:"failed", stage:"before-backup", error:("job ended before the backup script produced a result (job status: " + $js + ")"),
      startedAt:$now, finishedAt:$now, durationSeconds:0}' > "$RESULT"
fi

BODY="$(jq -c \
  --arg runId "$GITHUB_RUN_ID" \
  --argjson attempt "${GITHUB_RUN_ATTEMPT:-1}" \
  --arg runUrl "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID" \
  --arg trigger "$GITHUB_EVENT_NAME" \
  --arg commit "$GITHUB_SHA" \
  '. + {runId:$runId, attempt:$attempt, runUrl:$runUrl, trigger:$trigger, commit:$commit}' "$RESULT")"

TS="$(date +%s)"
SIG="$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$REPORT_SECRET" | awk '{print $NF}')"

if curl -fsS --retry 3 --retry-delay 5 --max-time 20 \
     -X POST "$DASHBOARD_URL/api/backup/report" \
     -H "content-type: application/json" \
     -H "x-timestamp: $TS" \
     -H "x-signature: $SIG" \
     --data "$BODY" > /dev/null; then
  echo "Reported to dashboard."
else
  echo "::warning::could not report to the dashboard (the watchdog will notice if backups go silent)"
fi

if [ -n "${HEALTHCHECK_URL:-}" ]; then
  if [ "$(jq -r .status "$RESULT")" = "success" ]; then
    curl -fsS -m 10 --retry 3 "$HEALTHCHECK_URL" > /dev/null || true
  else
    curl -fsS -m 10 --retry 3 "${HEALTHCHECK_URL%/}/fail" > /dev/null || true
  fi
fi
exit 0
```

---

## 6. `scripts/drill-bootstrap.sql`

Creates the minimum Supabase-flavoured scaffolding in the throwaway Postgres so that tables in your `public` schema can be created and loaded. If you use other extensions in `public` tables (for example `vector`), change the service image in the workflow and add the matching `create extension` line.

```sql
-- Roles that policies and grants commonly reference
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role', 'supabase_admin'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      execute format('create role %I nologin', r);
    end if;
  end loop;
end $$;

-- Extensions that Supabase installs in the "extensions" schema
create schema if not exists extensions;
create extension if not exists "uuid-ossp" schema extensions;
create extension if not exists pgcrypto    schema extensions;

-- Minimal auth stubs so defaults, policies and foreign keys have something to point at
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text);

create or replace function auth.uid()  returns uuid  language sql stable as $$ select null::uuid $$;
create or replace function auth.role() returns text  language sql stable as $$ select 'anon'::text $$;
create or replace function auth.jwt()  returns jsonb language sql stable as $$ select '{}'::jsonb $$;
```

What the drill proves: every table in `public` can be recreated and loaded from the dump, and row totals match. What it does not prove: restoration of `auth`, `storage`, or extension-specific objects. That is what the quarterly manual restore covers.

---

## 7. First run and verification

```bash
git add . && git commit -m "Add Supabase backup pipeline" && git push

# Run once, including the drill
gh workflow run supabase-backup -f drill=true
gh run watch
```

Checklist after the first run:

- [ ] The run is green and `Backup OK: supabase-….zip.age` appears in the log.
- [ ] Google Drive (web UI) shows `supabase-backups/daily/<file>.zip.age`. Because of the `drive.file` scope, this folder will only be visible to rclone-created content; that is normal and it still shows in your Drive.
- [ ] The dashboard shows a new row with status `success` and the drill result.
- [ ] Download the file, decrypt it with your private key, unzip it, and run `pg_restore --list` on it.
- [ ] Re-run with a deliberately wrong password in `SUPABASE_DB_URL` and confirm a failure row and a Telegram alert. Restore the correct secret afterwards.

Decrypt test:

```bash
age --decrypt -i age-key.txt -o test.zip supabase-YYYYMMDDTHHMMSSZ.zip.age
unzip test.zip && pg_restore --list supabase-*.dump | head
```

---

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `connection refused` / `Network is unreachable` at preflight | Using the direct `db.<ref>.supabase.co` host (IPv6) | Use the **Session pooler** string, port 5432 |
| `prepared statement … does not exist`, or `pg_dump` hangs | Port 6543 (Transaction pooler) | Switch to port 5432 |
| `password authentication failed` | Wrong or unencoded password, or wrong pooler username format | URL-encode the password; username must be `role.<project-ref>` |
| `server version mismatch` from `pg_dump` | Supabase Postgres is newer than `PG_MAJOR` | Raise `PG_MAJOR` (client must be ≥ server) |
| `invalid_grant` / `Token has been expired or revoked` | OAuth app still in Testing mode, or access revoked | Publish the app to Production, run `rclone config reconnect gdrive:` and update `RCLONE_CONF` |
| `directory not found` for `supabase-backups` | Folder was created by hand in the Drive UI | Delete it and let rclone create it (`drive.file` scope cannot see manual folders) |
| `expected table public.x is missing` | `EXPECTED_TABLES` typo or the table was renamed or dropped | Fix the variable. If the table really vanished, that is the alert doing its job. |
| Drill fails with `tablesRestored` lower than expected | A table uses an object that is not in the bootstrap (extension, custom type) | Add it to `drill-bootstrap.sql` or use a richer service image |
| Report step warns `could not report to the dashboard` | Wrong `DASHBOARD_URL`, wrong `BACKUP_REPORT_SECRET`, server clock skew over 5 min | Compare secrets on both sides; check Vercel function logs |
| Workflow stopped running after weeks | Public repo with no activity for 60 days, or schedule disabled | Keep the repo private; re-enable under the Actions tab |
| Scheduled run starts 10–60 minutes late | Normal GitHub scheduler delay | Dashboard thresholds already allow for this |
