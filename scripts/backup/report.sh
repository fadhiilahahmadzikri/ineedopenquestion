#!/usr/bin/env bash
# Reports run outcome from out/result.json to the dashboard via HMAC-SHA256.
set -uo pipefail

if [ -z "${DASHBOARD_URL:-}" ] || [ -z "${REPORT_SECRET:-}" ]; then
  echo "Skipping dashboard report: DASHBOARD_URL or REPORT_SECRET is not set."
  exit 0
fi

RESULT="out/result.json"
JOB_STATUS="${JOB_STATUS:-unknown}"

if [ ! -f "$RESULT" ]; then
  mkdir -p out
  now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  jq -n --arg now "$now" --arg js "$JOB_STATUS" \
    '{status:"failed", stage:"before-backup", error:("job ended before result generation (" + $js + ")"),
      startedAt:$now, finishedAt:$now, durationSeconds:0}' > "$RESULT"
fi

BODY="$(jq -c \
  --arg runId "$GITHUB_RUN_ID" \
  --arg runUrl "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID" \
  '. + {runId:$runId, runUrl:$runUrl}' "$RESULT")"

TS="$(date +%s)"
SIG="$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$REPORT_SECRET" | awk '{print $NF}')"

if curl -fsS --retry 3 --retry-delay 5 --max-time 20 \
     -X POST "${DASHBOARD_URL%/}/api/backup/report" \
     -H "content-type: application/json" \
     -H "x-timestamp: $TS" \
     -H "x-signature: $SIG" \
     --data "$BODY" > /dev/null; then
  echo "Reported backup run to dashboard."
else
  echo "::warning::could not report backup run to dashboard"
fi

if [ -n "${HEALTHCHECK_URL:-}" ]; then
  if [ "$(jq -r .status "$RESULT")" = "success" ]; then
    curl -fsS -m 10 --retry 3 "$HEALTHCHECK_URL" > /dev/null || true
  else
    curl -fsS -m 10 --retry 3 "${HEALTHCHECK_URL%/}/fail" > /dev/null || true
  fi
fi
exit 0
