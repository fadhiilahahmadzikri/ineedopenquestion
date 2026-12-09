# 01. Blueprint: phased plan with exit gates

`SLUG` is the `APP_SLUG` input. Commands use `bunx`; `npx` works the same. Do not start a phase before the previous exit gate is met. When a gate fails, fix the cause or stop and report; never relax a gate to move on.

## Phase 0. Preflight

1. Read `00-human-checklist.md` and `02-paradigm.md`. Load the skills you need.
2. Confirm the inputs: `.env.cloudflare.local` exists, plus `APP_SLUG`, `MEDIA_DOMAIN`, `IMAGES_VISIBILITY`. Missing inputs fall back to `private` and `none`; state the fallback in your first message.
3. Git guard: `git check-ignore -q .env.cloudflare.local` must succeed. If not, append `.env.cloudflare.local` and `*.env.generated` to `.gitignore` first.
4. Load credentials into the shell: `set -a; . ./.env.cloudflare.local; set +a`.
5. Tooling: `bun --version`, `bunx wrangler --version`, `bunx wrangler whoami` (must list the expected account).
6. Inspect only these parts of the repository: `package.json`, the auth guard used by existing API routes, the data-access layer (Supabase client or ORM and its migration tool), how env vars are read, any existing upload UI. Do not crawl the repo.
7. Copy `skills/r2-provision/scripts/` to `scripts/r2/`. Install the signer: `bun add aws4fetch`.

Exit gate: `whoami` shows the account; the data layer and auth mechanism are identified and written in your first report.

## Phase 1. Provision dev

Use skill `r2-provision`. Names: `${SLUG}-images-dev`, `${SLUG}-audio-dev`.

```
bunx wrangler r2 bucket create ${SLUG}-images-dev --location apac
bunx wrangler r2 bucket create ${SLUG}-audio-dev --location apac
bunx wrangler r2 bucket cors set ${SLUG}-images-dev --file <dev cors file> --force
bunx wrangler r2 bucket cors set ${SLUG}-audio-dev --file <dev cors file> --force
bunx wrangler r2 bucket lifecycle add ${SLUG}-images-dev pending-expire pending/ --expire-days 1 --force
bunx wrangler r2 bucket lifecycle add ${SLUG}-audio-dev pending-expire pending/ --expire-days 1 --force
bunx wrangler r2 bucket dev-url get ${SLUG}-images-dev
```

Mint the dev runtime credential, then merge `r2.dev.env.generated` into `.env.local`:

```
node scripts/r2/mint-r2-token.mjs --name "${SLUG}-media-dev" \
  --buckets ${SLUG}-images-dev,${SLUG}-audio-dev --out r2.dev.env.generated \
  --extra R2_BUCKET_IMAGES=${SLUG}-images-dev --extra R2_BUCKET_AUDIO=${SLUG}-audio-dev
```

Exit gate: `bucket info`, `cors list` and `lifecycle list` for both buckets show the expected configuration; r2.dev access is disabled; `scripts/r2/smoke-r2.mjs` passes against the dev images bucket (see `r2-verify`).

## Phase 2. Build the application

Use skills `r2-upload-pipeline` and `r2-media-policy`. Order: migration, config, ports, R2 adapter, repository, use cases, route handlers, client hook, UI wiring, tests.

Exit gate: typecheck, lint, unit tests and `next build` pass. No file above 500 lines.

## Phase 3. Verify on dev

Use skill `r2-verify`. Run infrastructure smoke, application tests and the in-browser preprocessing tests. Write the evidence report.

Exit gate: every check is PASS, or listed as NOT VERIFIED with the reason.

## Phase 4. Production

Stop and ask the human to confirm before this phase starts.

1. Names: `${SLUG}-images-prod`, `${SLUG}-audio-prod`. Same commands as Phase 1 with the production CORS file (exact production origins only).