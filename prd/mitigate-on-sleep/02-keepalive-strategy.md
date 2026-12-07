# Keepalive Strategy: Preventing Supabase Free Auto-Pause with GitHub Actions

Read 01-supabase-pause-facts.md first. This file explains the design and why. 03-implementation.md has the steps and code.

## Goal

Generate real database activity on a Supabase Free project at least once a day, from GitHub Actions, and know immediately when it stops working.

## Design decisions

1. Do a real write, not a plain GET.
   The docs never define "activity". A write through the project API follows the same path as real app traffic and is the strongest signal available.

2. Single-row heartbeat table behind a SECURITY DEFINER function.
   - Table `keepalive` holds exactly one row (id is constrained to 1).
   - RLS is enabled with no policies, so the table is not reachable directly.
   - Function `keepalive_ping()` updates that row and returns the timestamp. It is bounded: it can never grow the table, so abuse by anyone holding the public key is harmless.

3. Public key only.
   Use the publishable key (or legacy anon key). Never put the service_role key in GitHub secrets for this.

4. Daily schedule at an off-peak odd minute.
   Seven attempts per 7-day window against a "few per day" requirement tolerates skipped or delayed runs.

5. Dedicated private repository.
   Auto-disable after 60 days applies to public repositories. A private repo avoids the problem entirely. A public-repo fallback exists in 03-implementation.md but is unverified.

6. Retries inside the job, fail loudly, optional webhook alert.
   A silent failure becomes a paused project a week later. The job must exit non-zero on any bad response, including a `null` result, which means the heartbeat row is missing.

7. No third-party actions.
   The job is one `curl` call in a `run` step. Nothing to pin, update or audit.

## Rejected options

- Direct psql connection: needs the database password in secrets, which is a much bigger blast radius than a public key. GitHub-hosted runners are IPv4 and the direct Supabase connection is typically IPv6, so it would also need the pooler string.
- Dummy commits to keep the repo active: noisy history and only solves the GitHub side.
- pg_cron inside Supabase: unverified as activity and cannot run once the project is paused.
- External uptime pingers as the primary mechanism: a GET-only ping may not count as a write. Fine as an optional second trigger for redundancy, not as the main path.

## Residual risks

- Supabase may change how activity is measured. This approach is a mitigation, not a guarantee, and Supabase says so itself.
- Key rotation or project URL change breaks the job. The failure alert is what catches it.
- GitHub outages or skipped schedules. Daily cadence absorbs a few misses.
- Supabase Free also has no automatic backups. Keepalive does not protect data. Out of scope here, but worth a separate scheduled `pg_dump` if the data matters.

## When to stop using this

If real users or a client depend on the project being always available, upgrade to Pro ($25 per month at the time of fetching). Paid projects are never paused, and the keepalive becomes unnecessary.
