# Implementation: Supabase Keepalive via GitHub Actions

Prerequisites: read 01-supabase-pause-facts.md and 02-keepalive-strategy.md.

## Inputs to collect before starting

- Supabase project URL, format `https://<project-ref>.supabase.co`.
- The publishable key (starts with `sb_publishable_`) or the legacy anon key (JWT starting with `eyJ`).
- Target GitHub repository. Default: a new private repository dedicated to this job.
- Optional: a webhook URL (Discord or similar) for failure alerts.

Never ask for or use the service_role key.

Before finalizing, confirm in the current Supabase API keys docs which headers the key type requires. The script below sends `apikey` always and adds `Authorization: Bearer` only for JWT-style keys.

## Step 1: Database setup

Run in the Supabase SQL editor.

```sql
create table if not exists public.keepalive (
  id smallint primary key default 1 check (id = 1),
  last_ping_at timestamptz not null default now(),
  ping_count bigint not null default 0
);

alter table public.keepalive enable row level security;

insert into public.keepalive (id) values (1) on conflict (id) do nothing;

create or replace function public.keepalive_ping()
returns timestamptz
language sql
security definer
set search_path = public
as $$
  update public.keepalive
  set last_ping_at = now(), ping_count = ping_count + 1
  where id = 1
  returning last_ping_at;
$$;

revoke all on function public.keepalive_ping() from public, anon, authenticated;
grant execute on function public.keepalive_ping() to anon;
```

Test from a terminal with real values:

```bash
curl -sS -X POST "https://<project-ref>.supabase.co/rest/v1/rpc/keepalive_ping" \
  -H "apikey: <key>" \
  -H "Content-Type: application/json" \
  -d '{}'
```

Expected: a JSON timestamp string. `null` means the row with id 1 is missing.

## Step 2: GitHub repository and secrets

Create the private repository, then add these repository secrets under Settings, Secrets and variables, Actions:

- `SUPABASE_URL`
- `SUPABASE_KEY`
- `ALERT_WEBHOOK_URL` (optional)

## Step 3: Workflow

Create `.github/workflows/supabase-keepalive.yml`:

```yaml
name: supabase-keepalive

on:
  schedule:
    - cron: "23 2 * * *"
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: supabase-keepalive
  cancel-in-progress: false

jobs:
  ping:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Ping Supabase
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_KEY: ${{ secrets.SUPABASE_KEY }}
        run: |
          set -euo pipefail

          headers=(-H "apikey: ${SUPABASE_KEY}" -H "Content-Type: application/json")
          if [[ "${SUPABASE_KEY}" == eyJ* ]]; then
            headers+=(-H "Authorization: Bearer ${SUPABASE_KEY}")
          fi

          response=$(curl --silent --show-error --fail-with-body \
            --max-time 30 --retry 4 --retry-delay 15 --retry-all-errors \
            -X POST "${SUPABASE_URL%/}/rest/v1/rpc/keepalive_ping" \
            "${headers[@]}" \
            -d '{}')

          if [[ -z "${response}" || "${response}" == "null" ]]; then
            echo "heartbeat row missing or empty response"
            exit 1
          fi

          echo "ping ok: ${response}"

      - name: Notify on failure
        if: failure()
        env:
          ALERT_WEBHOOK_URL: ${{ secrets.ALERT_WEBHOOK_URL }}
        run: |
          if [ -n "${ALERT_WEBHOOK_URL}" ]; then
            curl --silent --max-time 15 -X POST \
              -H "Content-Type: application/json" \
              -d "{\"content\":\"Supabase keepalive failed in ${GITHUB_REPOSITORY}, run ${GITHUB_RUN_ID}\"}" \
              "${ALERT_WEBHOOK_URL}"
          fi
```

The cron is UTC, so 02:23 UTC is 09:23 in Asia/Jakarta. To cover a second free project, duplicate the first step with `SUPABASE_URL_2` and `SUPABASE_KEY_2`, and create the same SQL in that project.

## Step 4: Verification checklist

1. Trigger the workflow manually from the Actions tab (`workflow_dispatch`). It must finish green.
2. In the SQL editor run `select * from public.keepalive;`. `ping_count` must have increased and `last_ping_at` must be recent.
3. Break the key on purpose in the secret, run again, and confirm the job fails and the alert fires. Then restore the key.
4. After 24 hours confirm a run triggered by `schedule` exists in the Actions list.
5. After 8 days confirm no pause warning email arrived from Supabase.

## Public repository fallback (unverified)

Only use this if the repository must be public. GitHub disables scheduled workflows in public repos after 60 days without repository activity. One option is to re-enable the workflow from inside itself on every run. It is not confirmed that enabling an already-enabled workflow resets the inactivity timer, so test it before trusting it, and prefer a private repository.

Add to the workflow:

```yaml
permissions:
  contents: read
  actions: write
```

And a final step:

```yaml
      - name: Reset schedule timer
        if: always()
        continue-on-error: true
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh workflow enable supabase-keepalive.yml --repo "${GITHUB_REPOSITORY}"
```

If this does not hold up, the alternative is the community action `PhrozenByte/gh-workflow-immortality`, which needs a fine-grained token with Actions read and write on the repository. The workflow that runs it must be covered by it too, or it will be suspended as well.

## Acceptance criteria

- A scheduled run succeeds every day for 8 consecutive days.
- `ping_count` in the database increases by one per run.
- A deliberately broken key produces a failed run and an alert.
- No secret value appears in any log.
- No service_role key exists in the repository or its secrets.
