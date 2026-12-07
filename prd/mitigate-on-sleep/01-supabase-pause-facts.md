# Supabase Free Plan Pausing: Verified Facts

Fetched: 2026-12-07. Re-verify against the sources at the bottom before relying on any number. Supabase has changed free-tier terms before.

## Pausing rules

- Only Free plan projects are paused for inactivity. Pro, Team and Enterprise projects are never paused.
- A project is paused when it shows too little database activity over a 7-day window.
- Supabase emails the project owner about one week before the pause and again once it happens.
- Documented as usually sufficient: a few user requests to the database per day across the previous week. Supabase states this is not a guarantee.
- Documented ways to generate activity: opening the project in the dashboard, calling the project API, or sending requests from the connected application.
- Free plan allows 2 active projects. Paused projects do not count toward that limit.
- A paused project keeps its data and settings and can be resumed from the dashboard. The current docs page states a 1 year restore window. An older docs page stated 90 days. Assume the shorter value.
- Free plan has no automatic backups.

## What is not established

- Whether a bare connection with no query counts as activity. The docs say "database activity" without defining it. An unofficial community answer claims a write is required. Design for a real write.
- Whether pg_cron jobs inside the project count. Not confirmed in any official page. Do not rely on it. A paused project cannot run pg_cron anyway.
- The exact internal threshold. It is not published.

## GitHub Actions scheduling rules

- In public repositories, scheduled workflows are automatically disabled after 60 days with no repository activity. The docs name public repositories only.
- Forked public repositories have scheduled workflows disabled by default.
- Scheduled runs are best effort and can be delayed or skipped under load. Cron runs in UTC. Avoid minute 0 because it is the busiest slot.
- Failure notifications for scheduled workflows go to the user who last edited the cron line. Verify this in the notification settings of that account.
- Private repositories on the Free plan get a monthly Actions minutes quota. A keepalive job bills roughly one minute per run. Check the current quota on the GitHub billing page.

## Sources

- https://supabase.com/docs/guides/platform/pausing-projects
- https://supabase.com/kb/faqs/platform/free-project-pausing
- https://supabase.com/pricing.md
- https://supabase.com/docs/guides/platform/billing-faq
- https://github.com/orgs/supabase/discussions/13121 (unofficial, community answer)
- https://docs.github.com/en/actions/using-workflows/disabling-and-enabling-a-workflow
