# 01 - Cloudflare R2 Platform Reference (Free Tier)

Audience: AI coding agent implementing image upload on a NestJS backend.
Fetched: 2026-11-11. Reading order: 01 (facts) -> 02 (philosophy and policy) -> 03 (NestJS blueprint).

This file contains only verified platform facts and gotchas. It makes no design decisions; those live in file 02.

## 0. Ground rules for the agent

- Cloudflare docs change. Before implementing, re-fetch the pages listed in section 12 (at minimum pricing and limits). If a number differs from this file, the fetched page wins; tell the user what changed.
- Do not ask the user to paste secrets into chat. Read credentials from environment variables only. Never log credentials or presigned URLs.
- Some third-party pages claim R2 has no free tier. That contradicts Cloudflare's own pricing page. Trust the official docs.
- Do not pin or invent package versions. Install the latest with bun and read the installed version afterwards.

## 1. Free tier (Standard storage only)

| Resource | Free per month | Overage price |
| --- | --- | --- |
| Storage | 10 GB-month | $0.015 per GB-month |
| Class A operations (writes, lists, mutations) | 1 million | $4.50 per million |
| Class B operations (reads) | 10 million | $0.36 per million |
| Egress to Internet | Free, always | Free |

Rules that matter:

- The free tier applies to Standard storage only. Infrequent Access storage has no free tier and must not be used.
- Usage above the allowance is billed and the bucket stays accessible. There is no hard spending cap. Cloudflare will not stop the service for you. The application must enforce its own budget (see file 02, section 6).
- Billing units round up (1,000,001 operations bills as 2 million; 1.1 GB-month bills as 2 GB-month).
- Storage is metered in GB-month (a time-weighted amount), so brief peaks are not billed as full months. Still treat the allowance as a ceiling on peak stored bytes; it is the conservative reading.
- Operations that fail with 401 Unauthorized are not billed.
- Account prerequisite: R2 must be enabled on the Cloudflare account before an S3 API token can be created, and Cloudflare may ask for a payment method at that moment. This is a human step. The free allowance applies automatically afterwards.

## 2. Operation classes

| Class | Includes (non exhaustive) |
| --- | --- |
| A (expensive, mutating) | PutObject, CopyObject, ListObjects, ListBuckets, CreateMultipartUpload, UploadPart, UploadPartCopy, CompleteMultipartUpload, ListMultipartUploads, ListParts, PutBucketCors, PutBucketLifecycleConfiguration, PutBucketEncryption, lifecycle storage-tier transition |
| B (cheap, reading) | GetObject, HeadObject, HeadBucket, GetBucketCors, GetBucketLifecycleConfiguration, GetBucketEncryption, GetBucketLocation |
| Free | DeleteObject, DeleteBucket, AbortMultipartUpload |

Consequences:

- Deletes are free. Delete aggressively (replaced avatars, orphans).
- Avoid ListObjects in hot paths. It is Class A. Keep existence and inventory in the database.
- Presigning a URL is a local computation and makes no request to R2. The operation is counted only when someone later uses the URL.
- Reads served from Cloudflare's edge cache through a custom domain do not reach R2 and therefore are not R2 operations. Reads through a presigned URL always reach R2.

## 3. Limits

| Limit | Value |
| --- | --- |
| Object size | up to 5 TiB (4.995 TiB) |
| Single PutObject or single part | up to 5 GiB (4.995 GiB) |
| Multipart parts | 10,000 |
| Object key length | 1,024 bytes |
| Custom metadata size | 8,192 bytes |
| Concurrent writes to the same key | 1 per second; higher rates return HTTP 429 |
| Buckets per account | very large (not a constraint) |
| Custom domains per bucket | docs show 100 in the latest revision (older revisions showed 50); not a constraint |
| Cloudflare REST API (management, not S3) | 1,200 requests per 5 minutes per account |
| r2.dev public URL | rate limited (429), not for production |

Implication: never overwrite the same key repeatedly. Use immutable, content-addressed or unique keys.

## 4. S3 API access

- Endpoint: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (path-style).
- Region: `auto`. An empty region or `us-east-1` is aliased to `auto`. Any other value fails.
- Jurisdiction buckets (for example EU) must use the jurisdiction endpoint, such as `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. Default buckets use the endpoint above.
- R2 implements a subset of the S3 API. Some features are not implemented (for example parts of checksum handling and some bucket-level operations). Check the compatibility page (section 12) before using any unusual S3 feature.
- Conditional PutObject headers (`If-Match`, `If-None-Match`) are supported and evaluated atomically.

## 5. Critical SDK gotcha: checksums

Recent AWS SDK for JavaScript v3 releases (introduced around 3.729) compute checksums by default. Against R2 this breaks uploads and presigned uploads (it signs the checksum of an empty body into presigned PUT URLs, and R2 rejects the real upload; failures show up as `SignatureDoesNotMatch` or rejected PutObject).

Mandatory client configuration:

```ts
new S3Client({
  region: 'auto',
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
```

Add an integration test that performs a real upload and a real presigned GET against R2 so a future SDK upgrade cannot silently break this.

## 6. API tokens and credentials

- Create in dashboard: R2 -> Manage R2 API Tokens -> Create API token.
- Prefer Account API tokens over User API tokens. A User token becomes inactive when the user is removed from the account.
- Permissions: `Object Read & Write` and `Object Read only` can be scoped to specific buckets. `Admin` permissions are account-wide and cannot be bucket-scoped. Use `Object Read & Write` scoped to one bucket for the application.
- `Object Read & Write` and `Object Read only` work with the S3 API, not with the Cloudflare REST API.
- S3 credentials: Access Key ID is the token id; Secret Access Key is the SHA-256 hash of the token value. The dashboard shows both at creation time (shown once).
- Use one token per bucket (public bucket token, private bucket token) so a leak of one does not expose the other.
- Temporary credentials exist (scoped to one bucket, optional prefixes or objects, TTL up to 7 days, never broader than the parent token). They are not needed for the proxied upload design in file 02.

## 7. Presigned URLs

- Supported methods: GET, HEAD, PUT, DELETE.
- Expiry: 1 second to 7 days.
- Presigned POST (HTML form upload) is not supported. Use presigned PUT if direct upload is ever needed.
- Presigned URLs work only on the S3 API domain (`<ACCOUNT_ID>.r2.cloudflarestorage.com`), not on custom domains. Therefore presigned URLs bypass Cloudflare's edge cache and every use is an R2 operation.
- Treat a presigned URL as a bearer token. Use short expiry. For uploads, restrict Content-Type when signing.
- Browsers using presigned URLs via `fetch` need a CORS policy on the bucket. A plain `<img src>` does not need CORS.

```ts
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const url = await getSignedUrl(
  client,
  new GetObjectCommand({ Bucket, Key }),
  { expiresIn: 300 },
);
```

## 8. Public access and delivery

- Buckets are private by default. Public access is enabled per bucket, so public and private images need separate buckets.
- Two ways to expose a public bucket:
  - Custom domain (production): domain must be a zone in the same Cloudflare account (otherwise partial CNAME setup). Enables Cloudflare Cache, WAF rules, access controls, bot management, analytics. Cloudflare provisions DNS and TLS.
  - r2.dev managed subdomain (development only): rate limited, throttled bandwidth, no WAF or cache features.
- Public buckets do not list contents at the domain root.
- If WAF or Cloudflare Access is used on a custom domain, disable the r2.dev URL, otherwise the bucket remains reachable there.
- Caching: Cloudflare caches R2 content at the edge based on cache rules. Image extensions such as `.webp` are cacheable by default. Verify with the `cf-cache-status` response header (expect HIT on the second request). Smart Tiered Cache is optional. Tiered Cache in the classic form is not compatible with R2 responses.
- Egress from R2 (S3 API, Workers API, r2.dev, custom domains) is free.

## 9. CORS

- Needed only when a browser script reads or writes R2 URLs cross-origin (fetch, canvas on a presigned or public URL, direct browser PUT). With the proxied upload design the browser talks to NestJS, so R2 CORS is usually unnecessary.
- Origin values must match exactly (scheme, host, port). A request without an `Origin` header returns no CORS headers (curl will show none unless `Origin` is sent).
- Propagation can take up to about 30 seconds.
- If a CORS policy is changed on a bucket already served by a custom domain, purge the cache for that hostname.
- Two accepted shapes (verify against current docs):

Dashboard JSON tab:

```json
[
  {
    "AllowedOrigins": ["https://app.example.com"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Wrangler file (`bunx wrangler r2 bucket cors set <BUCKET> --file cors.json`):

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET"]
      }
    }
  ]
}
```

## 10. Lifecycle rules

- Up to 1,000 rules per bucket; scoped by key prefix; actions: delete objects after an age, abort incomplete multipart uploads, transition to Infrequent Access (do not use).
- Buckets already have a default rule that aborts incomplete multipart uploads after 7 days.
- A deleted object is no longer billable.
- Apply via dashboard, `bunx wrangler r2 bucket lifecycle set <BUCKET> --file rules.json`, or S3 PutBucketLifecycleConfiguration (a Class A operation).
- Wrangler file shape (verify against current docs):

```json
{
  "rules": [
    {
      "id": "expire-test-objects",
      "enabled": true,
      "conditions": { "prefix": "" },
      "deleteObjectsTransition": {
        "condition": { "type": "Age", "maxAge": 86400 }
      }
    }
  ]
}
```

## 11. Adjacent facts used by file 02 and 03

- sharp (Node image library): prebuilt binaries decode JPEG, PNG, WebP, AVIF, TIFF, GIF, SVG. They do not decode HEVC-compressed HEIC (iPhone default format) because of patents. HEIC support requires a custom libvips build. A HEIC file can pass `metadata()` and then fail on decode. Detect with `metadata().format === 'heif'` and `metadata().compression === 'hevc'`; AVIF also reports `format: 'heif'` but with `compression: 'av1'` and decodes fine.
- sharp strips metadata (EXIF, GPS) from output by default unless `withMetadata` is called.
- NestJS: v12 was released on 2026-08-27 (full ESM migration, Standard Schema validation in route decorators). v11 remains supported with security fixes. The agent must detect the project's installed version and module system and adapt; it must not migrate the project.
- AWS SDK v3 (`@aws-sdk/client-s3`) releases several times per week. Install latest; do not pin to a number from this file.
- Cloudflare Images has its own free allowance for unique transformations (5,000 per month at last check). It is an optional future way to produce thumbnails without storing them. Not used in v1.

## 12. Pages to re-fetch before implementing

- https://developers.cloudflare.com/r2/pricing/
- https://developers.cloudflare.com/r2/platform/limits/
- https://developers.cloudflare.com/r2/api/s3/api/
- https://developers.cloudflare.com/r2/api/tokens/
- https://developers.cloudflare.com/r2/api/s3/presigned-urls/
- https://developers.cloudflare.com/r2/api/s3/temporary-credentials/
- https://developers.cloudflare.com/r2/buckets/public-buckets/
- https://developers.cloudflare.com/r2/buckets/cors/
- https://developers.cloudflare.com/r2/buckets/object-lifecycles/
- https://developers.cloudflare.com/r2/llms.txt (index of all R2 docs pages, usable as a map)

## 13. Fact checklist the agent must confirm and report

- Free tier numbers (10 GB, 1 M Class A, 10 M Class B) still current.
- Whether the Cloudflare account already has R2 enabled (ask the user; do not guess).
- Whether the user has a domain managed by Cloudflare for the public bucket custom domain (if not, say so; r2.dev is development only).
- Installed versions of NestJS, `@aws-sdk/client-s3`, and sharp, and the project's module system (CJS or ESM).
