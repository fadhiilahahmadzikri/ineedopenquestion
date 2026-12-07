# Supabase → Google Drive Backup: Architecture & Provisioning Guide

**Scope:** backup only. Nothing here changes your application.
**Stack:** Supabase (free plan) · GitHub Actions · Google Drive (via rclone) · Vercel (dashboard) · age encryption.
**Companion files:** `02-github-actions-workflow-and-scripts.md` (all code to commit) and `03-backup-monitoring-dashboard.md` (dashboard, alerts, API).

---

## 1. Goals and decisions

| Item | Decision | Why |
|---|---|---|
| RPO (max data loss) | 24 hours | One scheduled backup per day. |
| RTO (time to recover) | A few hours, by manual restore | Restore is a rehearsed runbook (section 9), not automation. |
| Scheduler | GitHub Actions cron | Vercel serverless has no `pg_dump`, no persistent disk, and Hobby cron is once per day with drift. |
| Backup format | `pg_dump --format=custom`, zipped, then **age-encrypted** | Custom format is compressed and restorable per table. Encryption means Drive never holds readable data. |
| Destination | Google Drive, folders `daily/` and `monthly/` | Already available to you, free up to 15 GB. |
| Retention | 30 daily + 12 monthly | Covers "I noticed a mistake last week" and "last quarter's data". |
| Monitoring | Signed run report → your dashboard, plus a watchdog that detects *silence* | A failed run can report itself. A run that never started cannot. |
| Restore proof | Weekly automated restore drill + quarterly manual full restore | A backup you have never restored is a hope, not a backup. |

### What is and is not covered

| Covered | Not covered (needs separate handling) |
|---|---|
| All tables, data, indexes, functions, RLS policies, triggers in the Postgres database, including the `auth` schema data | **Supabase Storage files** (buckets, images, uploads). The dump contains only database rows. |
| Schema and data at the moment of the dump | Edge Functions source (keep in git), Supabase project settings, API keys, auth provider config (keep a written note or `supabase` CLI config in git) |

---

## 2. Architecture

```
                      ┌────────────────────────────────────────────────────┐
  cron 19:17 UTC      │  GitHub private repo  "db-backup-ops"              │
  (= 02:17 WIB)  ───▶ │  Workflow: supabase-backup  (ubuntu-24.04, ≤30min) │
  or manual dispatch  └──────────────────────┬─────────────────────────────┘
                                             │
   ┌──────────────┬───────────────┬──────────┴────────┬──────────────────┬──────────────────┐
   ▼              ▼               ▼                   ▼                  ▼                  ▼
 1 Preflight   2 pg_dump       3 Verify          4 zip + age         5 Upload to       6 Retention
 size, tables  (custom fmt)    TOC + expected    encrypt, sha256     Drive, then       prune daily>30d,
 row counts    via Session     tables present                        rclone check      monthly>366d
               pooler :5432                                          (hash compare)
                                             │
                          7 Restore drill (Sundays / on demand)
                          restore into throwaway Postgres container, compare tables + rows
                                             │
                          8 Report (always runs, even on failure)
                                             │
              ┌──────────────────────────────┼───────────────────────────────┐
              ▼                              ▼                               ▼
   HMAC-signed JSON POST          Heartbeat ping (optional)        GitHub run log
   Vercel /api/backup/report      healthchecks.io
              │
              ▼
   "Ops" Supabase project (backup_runs, backup_alerts)
              │
              ├──▶ Dashboard  /backups  (status banner, KPIs, trends, run table)
              └──▶ Vercel Cron watchdog 23:00 UTC ──▶ Telegram alert if backup is late or missing

   Google Drive  /supabase-backups
        ├── daily/    supabase-YYYYMMDDTHHMMSSZ.zip.age   (30 days)
        └── monthly/  copy made on the 1st of each month  (12 months)
```

### Design principles

1. **Least privilege.** Drive access is limited to files rclone itself creates (`drive.file` scope). The database role used for backup is read-only. The repo is private and secrets live in a protected GitHub Environment.
2. **Encrypt before leaving the runner.** Only the *public* age key is in GitHub. A leaked GitHub secret cannot decrypt old backups.
3. **Verify at every hop.** Dump TOC check, zip integrity test, upload hash comparison, weekly restore.
4. **Alert on silence, not only on errors.** Three independent signals: the workflow report, the dashboard watchdog, and (optionally) an external heartbeat.
5. **Keep monitoring independent of what you back up.** The dashboard stores its data in a *separate* Supabase project, so a problem with production does not blind you.

---

## 3. What you must provision

| # | Item | Where | Output you need to keep |
|---|---|---|---|
| 1 | Private repo `db-backup-ops` (separate from your app repo) and a GitHub **Environment** named `backup`, restricted to the `main` branch | GitHub | Environment secrets and variables (section 4) |
| 2 | Google Cloud project with **Drive API** enabled, OAuth consent screen **published to Production**, scope `drive.file`, OAuth client of type **Desktop app** | Google Cloud Console | `client_id`, `client_secret` |
| 3 | rclone remote `gdrive` authorised with your own client ID | Your laptop | `rclone.conf` contents |
| 4 | age key pair | Your laptop | Public key `age1…` (goes to GitHub). Private key file (never goes to GitHub). |
| 5 | Backup database role (recommended) and the **Session pooler** connection string | Supabase production project | `SUPABASE_DB_URL` |
| 6 | A second free Supabase project, "ops", with the tables in file 03 | Supabase | `OPS_SUPABASE_URL`, service role key |
| 7 | Vercel environment variables and one cron entry | Vercel | See file 03, section 9 |
| 8 | Telegram bot (or email provider) for alerts | Telegram / Resend | Bot token, chat ID |
| 9 | Optional: healthchecks.io check with 26 h period and 3 h grace | healthchecks.io | Ping URL |

### Important Google Drive details

- **Publish the OAuth app to Production.** If the consent screen stays in "Testing", Google expires the refresh token after about 7 days and your backups will start failing a week after setup. Because `drive.file` is a non-sensitive scope, publishing does not require a Google review. You will see an "unverified app" screen once during login. That is expected for your own app.
- **Let rclone create the folders.** With the `drive.file` scope, rclone can only see files and folders that *it* created. A folder you create by hand in the Drive web UI will be invisible to it. The workflow runs `rclone mkdir` itself.
- **Use your own client ID.** rclone's shared default client is rate-limited and slow.
- **Trash counts against quota.** Deleted Drive files stay in Trash and still use space. The retention commands use `--drive-use-trash=false` so deletions are permanent.

### Backup database role (recommended)

Run in the Supabase SQL editor of the production project:

```sql
create role backup_user login password 'REPLACE_WITH_LONG_RANDOM_PASSWORD';
grant pg_read_all_data to backup_user;
```

If the `grant` is refused in your project, fall back to the default `postgres` user. The Session pooler username then is `postgres.<project-ref>`. For the custom role it is `backup_user.<project-ref>`.

Connection string shape (copy the exact host from the **Connect** button, choose **Session pooler**, port **5432**):

```
postgresql://backup_user.<project-ref>:<URL-ENCODED-PASSWORD>@<pooler-host>:5432/postgres?sslmode=require
```

Rules that cause most failures:

- Port **5432** on the pooler host (Session mode). Not 6543 (Transaction mode, which `pg_dump` cannot use).
- Not the `db.<ref>.supabase.co` host. It is IPv6-only unless you buy the IPv4 add-on, and GitHub runners are IPv4-only.
- URL-encode special characters in the password (`@` → `%40`, `#` → `%23`, `/` → `%2F`).
- No trailing space or newline when pasting into the secret.

---

## 4. Secrets and variables (GitHub Environment `backup`)

| Name | Type | Value |
|---|---|---|
| `SUPABASE_DB_URL` | Secret | Session pooler connection string (above) |
| `AGE_RECIPIENT` | Secret | Public key starting with `age1…` |
| `RCLONE_CONF` | Secret | Entire contents of `rclone.conf` |
| `BACKUP_REPORT_SECRET` | Secret | Random 32+ byte string, same value as in Vercel |
| `HEALTHCHECK_URL` | Secret (optional) | healthchecks.io ping URL |
| `DASHBOARD_URL` | Variable | `https://your-dashboard.vercel.app` (no trailing slash) |

Keep out of GitHub entirely: the **age private key**. Store it in your password manager and keep one offline copy (printed or on a USB stick). If you lose it, every backup is unreadable.

---

## 5. What happens on each run

1. **Preflight.** Connect, read database size, public table count, exact row total, and top 10 tables by rows.
2. **Dump.** `pg_dump` 17, custom format, `--no-owner --no-privileges`.
3. **Verify dump.** Size above a minimum, `pg_restore --list` succeeds, every table in `EXPECTED_TABLES` appears with both its definition and its data.
4. **Package.** `zip -9`, `zip -T` integrity test, `age` encrypt, SHA-256 of the final file. Plaintext copies are deleted.
5. **Upload.** `rclone copyto` to `daily/`, then `rclone check` compares hashes with Drive. On the 1st of the month a server-side copy goes to `monthly/`.
6. **Retention.** Delete `daily/` files older than 30 days and `monthly/` older than 366 days. Failures here are warnings, never failures of the backup.
7. **Restore drill** (Sundays or when requested). Restore the dump's `public` schema into a throwaway Postgres container and compare table count and row count with the source.
8. **Report.** Always runs. Sends a signed JSON document to the dashboard and pings the heartbeat.

---

## 6. Capacity and limits (free tiers)

| Resource | Limit to watch | Rule of thumb |
|---|---|---|
| Google Drive | 15 GB shared with Gmail and Photos | Footprint ≈ (30 + 12) × size of one encrypted backup. A 40 MB backup uses about 1.7 GB. |
| Supabase egress | Free plan monthly egress allowance (5 GB at time of writing, check your Usage page) | `pg_dump` pulls the raw data over the network, so monthly egress ≈ 30 × raw DB size. Daily backup is comfortable up to roughly 100 MB of data. Above that, move to every 2–3 days or weekly. |
| GitHub Actions minutes | 2,000 min/month on the free plan for private repos | A run takes about 3–6 minutes, so roughly 100–200 minutes per month. |
| Job timeout | Set to 30 min | Raise it if the dump grows. The dashboard shows the duration trend. |

---

## 7. Failure modes and how you find out

| Failure | Typical cause | Detected by |
|---|---|---|
| Connection error at preflight | Wrong pooler URL, password rotated, project paused (free projects pause after inactivity; do not assume the backup keeps it awake) | Failed report, Telegram alert |
| `pg_dump` version mismatch | Supabase upgraded Postgres above the client version | Failed report. Change `PG_MAJOR` in the workflow. |
| Google token expired or revoked | OAuth app left in "Testing", password change, access revoked | Failed upload stage |
| Drive full | Quota exhausted | Drive-free warning on the dashboard, then upload failure |
| Workflow never started | GitHub outage, schedule disabled (public repos auto-disable scheduled workflows after 60 days without repo activity), workflow file broken | Watchdog (no success for more than 26 h) and heartbeat |
| Backup "succeeds" but is empty or shrinks | Wrong database, dropped tables | Size anomaly alert, expected-tables check |
| Backups deleted from Drive | Accident or manual cleanup | Retention-count check on dashboard |
| Backup restorable only in theory | Encryption key lost, dump corrupt | Weekly drill (dump validity) and quarterly manual restore (key custody) |

---

## 8. Security model

- Repo is **private**. No `pull_request` triggers. The Environment `backup` allows only the `main` branch, so a branch or fork cannot read the secrets.
- Workflow permissions are `contents: read` only.
- Pin third-party actions to a major version (or a commit SHA for stricter control). Turn on Dependabot for `github-actions`.
- Database role is read-only. Rotate its password every 6–12 months and update the secret.
- Drive scope `drive.file` means a stolen rclone token cannot read the rest of your Drive.
- `.age` files are useless without the private key. Never put the private key in GitHub, Vercel, Drive, or chat.
- The dashboard ingest endpoint accepts only HMAC-signed requests with a 5-minute timestamp window.
- Do not enable shell tracing (`set -x`) in the scripts. It would print secrets.

---

## 9. Restore runbook

Do this on your laptop. Never restore directly over production as a first step.

### 9.1 Get and decrypt a backup

```bash
# 1. Download the .zip.age from Drive (daily/ or monthly/) into a working folder.
# 2. Decrypt with the PRIVATE key (kept in your password manager / offline copy)
age --decrypt -i age-key.txt -o backup.zip supabase-20261207T191700Z.zip.age

# 3. Unzip and inspect
unzip backup.zip
pg_restore --list supabase-20261207T191700Z.dump | head -50
```

### 9.2 Scenario A: "I deleted some rows or a table"

```bash
# Restore into a scratch local Postgres, then copy only what you need back.
docker run -d --name scratch -e POSTGRES_PASSWORD=pw -p 5433:5432 postgres:17
# (Create stub roles/extensions first if needed: see scripts/drill-bootstrap.sql in file 02.)
pg_restore --no-owner --no-privileges --schema=public \
  -t orders -d "postgresql://postgres:pw@localhost:5433/postgres" supabase-*.dump
# Inspect with psql, then export the rows and import them into production.
```

### 9.3 Scenario B: "Project is lost or corrupted"

1. Create a **new** Supabase project (same region). Wait until it is healthy.
2. Restore your tables and data:
   ```bash
   pg_restore --no-owner --no-privileges --schema=public \
     -d "$NEW_DB_URL" supabase-*.dump
   ```
3. Restore user accounts (data only, because the `auth` schema already exists in a new project). Expect some errors, so rehearse this once before you need it:
   ```bash
   pg_restore --data-only --schema=auth -d "$NEW_DB_URL" supabase-*.dump
   ```
4. Re-create Storage buckets and re-upload files from your separate Storage backup.
5. Update API keys and URLs in Vercel, redeploy, and run smoke tests.

### 9.4 Quarterly restore rehearsal checklist

- [ ] Download the newest `daily/` file **from Drive** (not from CI).
- [ ] Decrypt it with the private key from your password manager.
- [ ] Restore into a throwaway Supabase project or local Postgres.
- [ ] Spot-check row counts and the newest records.
- [ ] Time it and write the number in this file as your real RTO.

---

## 10. Rollout order

1. Create the repo and Environment `backup`.
2. Generate the age key pair. Store the private key safely. Test decrypting a sample file.
3. Create the Google Cloud project, publish the consent screen, create the OAuth client.
4. Run `rclone config` locally and save `rclone.conf` as the `RCLONE_CONF` secret.
5. Create the Supabase backup role and set `SUPABASE_DB_URL`.
6. Create the ops Supabase project and run the SQL from file 03.
7. Deploy the dashboard routes to Vercel and set its environment variables.
8. Commit the workflow and scripts from file 02.
9. Run the workflow manually with `drill = true`. Confirm: green run, file in Drive, row on the dashboard.
10. Break it on purpose (wrong password) and confirm you receive the Telegram alert. Fix it.
11. Optional but worth doing once: disable the workflow for two days and confirm the watchdog (and heartbeat) alert you about the missing backup. Then re-enable it.
12. Put the quarterly restore rehearsal in your calendar.
