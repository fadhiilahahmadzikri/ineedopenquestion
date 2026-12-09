# 00. Human checklist (about 15 minutes, done once)

Secrets never go into chat. They go into local files that git ignores.

## A. Confirm and decide

1. R2 is enabled on the Cloudflare account. R2 API tokens cannot be created before R2 is purchased, so the R2 page in the dashboard must show the plan as active with a payment method on file.
2. Decide three inputs and give them to the agent:

| Input | Meaning | If not given |
|---|---|---|
| `APP_SLUG` | Short lowercase name used in bucket names, for example `acme` | The agent proposes one and states it |
| `MEDIA_DOMAIN` | A hostname such as `media.example.com` under a domain that is (or can be added as) a zone in this same Cloudflare account, or `none` | `none` |
| `IMAGES_VISIBILITY` | `public` (served through the custom domain and Cloudflare cache) or `private` (served through short-lived signed links) | `private` |

`public` needs a `MEDIA_DOMAIN`. Public means anyone with the URL can read the image, so choose it only for non-sensitive images. Audio is always private.

## B. Create one bootstrap token (dashboard)

Cloudflare dashboard, Manage Account, Account API Tokens, Create Token, Create Custom Token. Menu labels can shift slightly; Cloudflare's guide is https://developers.cloudflare.com/fundamentals/api/get-started/create-token/

| Setting | Value |
|---|---|
| Name | `r2-bootstrap-<APP_SLUG>` |
| Permission (Account) | Workers R2 Storage: Edit |
| Permission (Account) | Account API Tokens: Edit (lets the agent mint the runtime credentials) |
| Permission (Zone), only if `MEDIA_DOMAIN` is used | Zone: Read and DNS: Edit, limited to the media zone |
| Account resources | Include your account |
| TTL | End date a few days from now, 7 days at most |
| IP filtering | Empty, unless the agent always runs from a fixed IP |

Risk, stated plainly: a token that can mint tokens is effectively an account key. Short TTL, local file only, revoke at handover (section E).

## C. Hand it to the agent (local file only)

Create `.env.cloudflare.local` in the repository root:

```
CLOUDFLARE_ACCOUNT_ID=<32 hex characters>
CLOUDFLARE_API_TOKEN=<bootstrap token value>
```

The Account ID is shown on the R2 overview page, or in the account overflow menu as Copy account ID. The agent must confirm the file is git-ignored before it reads it. Do not name it `.env` or `.env.local`.

## D. After the agent finishes: paste into Vercel

The agent writes `r2.dev.env.generated` and `r2.prod.env.generated` (git-ignored, mode 0600). In Vercel, Project Settings, Environment Variables:

| Variable | Production | Preview and Development | Notes |
|---|---|---|---|
| `R2_ACCOUNT_ID` | account id | account id | |
| `R2_ACCESS_KEY_ID` | prod token id | dev token id | |
| `R2_SECRET_ACCESS_KEY` | prod secret | dev secret | mark as Sensitive |
| `R2_BUCKET_IMAGES` | `<slug>-images-prod` | `<slug>-images-dev` | |
| `R2_BUCKET_AUDIO` | `<slug>-audio-prod` | `<slug>-audio-dev` | |
| `R2_IMAGES_PUBLIC_BASE_URL` | `https://media.example.com` | empty | omit entirely when images are private |

Never prefix these with `NEXT_PUBLIC_`. Redeploy after changing environment variables. Delete the generated files after pasting.

## E. Handover cleanup

1. Revoke the bootstrap token in the dashboard (Account API Tokens, delete).
2. Keep `.env.cloudflare.local` and `*.generated` out of git.