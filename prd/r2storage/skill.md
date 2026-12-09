---
name: r2-provision
description: Provision Cloudflare R2 buckets, CORS, lifecycle rules, optional custom domain and bucket-scoped S3 credentials headlessly with wrangler and the Cloudflare API, then emit env files for Vercel. Use for any R2 infrastructure change or credential minting.
---

# r2-provision

Infrastructure only. Application code is `r2-upload-pipeline`. Read `02-paradigm.md` first.

## Inputs

- `.env.cloudflare.local` with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (bootstrap token). Load with `set -a; . ./.env.cloudflare.local; set +a`.
- `APP_SLUG`, `MEDIA_DOMAIN` (or none), `IMAGES_VISIBILITY`.
- Target environment: `dev` or `prod`.

## Guards, always

1. `git check-ignore -q .env.cloudflare.local` succeeds. Otherwise add it and `*.env.generated` to `.gitignore` (see `templates/gitignore.snippet`).
2. `bunx wrangler whoami` shows the expected account.
3. Never print a secret. Do not `cat` env or generated files. Scripts print summaries without secrets.
4. Before creating anything, check whether it already exists. Do not touch resources this kit did not create.

## Naming

Buckets: `<slug>-images-<env>` and `<slug>-audio-<env>` with env `dev` or `prod`. Lowercase letters, digits, hyphens. Token names: `<slug>-media-<env>`.

## Step 1. Buckets

```
bunx wrangler r2 bucket info <bucket> --json
bunx wrangler r2 bucket create <bucket> --location apac
```

If `info` succeeds the bucket exists: stop unless it was created by this kit in an earlier run. Location hints apply only the first time a name is created. Use a different `--location` only if the human says users are elsewhere (hints: wnam, enam, weur, eeur, apac, oc).

## Step 2. CORS

Copy `templates/cors.dev.json` or `templates/cors.prod.json` to a working file. Replace every `REPLACE-WITH-...` placeholder with exact origins (scheme, host, port). Refuse to continue if `grep -q REPLACE-WITH <file>` still matches.

```
bunx wrangler r2 bucket cors set <bucket> --file <working file> --force
bunx wrangler r2 bucket cors list <bucket>
```

The list output must contain the origins, methods `GET`, `HEAD`, `PUT` and the headers you set (assumption A1). Propagation can take up to about 30 seconds. Origins must match exactly. Production gets only production origins.

## Step 3. Lifecycle

```
bunx wrangler r2 bucket lifecycle list <bucket>
bunx wrangler r2 bucket lifecycle add <bucket> pending-expire pending/ --expire-days 1 --force
bunx wrangler r2 bucket lifecycle add <bucket> abort-multipart "" --abort-multipart-days 1 --force
```

Add a rule only if no rule of that name is listed. If the empty-prefix positional is rejected (assumption A5), use the REST fallback:

```
curl -sS -X PUT "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/r2/buckets/<bucket>/lifecycle" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  --data '{"rules":[
    {"id":"pending-expire","enabled":true,"conditions":{"prefix":"pending/"},
     "deleteObjectsTransition":{"condition":{"type":"Age","maxAge":86400}}},
    {"id":"abort-multipart","enabled":true,"conditions":{"prefix":""},
     "abortMultipartUploadsTransition":{"condition":{"type":"Age","maxAge":86400}}}]}'
```

This body replaces all rules on the bucket; list first and merge. Verify with `lifecycle list`.
