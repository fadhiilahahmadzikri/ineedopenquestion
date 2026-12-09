# 03 - NestJS Integration Blueprint (R2 Image Upload)

Audience: AI coding agent. Prerequisites: read 01 (facts) and 02 (policy) first. This file is the executable plan. Scope: backend only (NestJS). Clients (Flutter, Next.js) are affected only through the HTTP contract in section 9.

## 0. Rules of engagement

These come from the user's standing coding standards. Follow all of them.

- Maximum 500 lines per file. No code comments. No emojis.
- Clean architecture with separation of concerns: domain, application (use cases and ports), infrastructure (adapters), presentation (HTTP). Keep modules small and consistent. Avoid nested ifs, callback pyramids and spaghetti.
- No over-engineering and no anxiety code. Know the type and impact of every value. If the database can do it (aggregates, constraints, locking), let it, instead of reshaping data in the backend.
- Internal code, logs, enums and identifiers are in English. Text shown to end users is Indonesian (section 8 of file 02).
- Do not read the whole codebase. Do the targeted discovery in section 1, then edit. Reuse existing patterns (config, auth guards, ORM, transactions, logging, exception filters) instead of introducing new ones.
- Do not change existing UI, themes, or fonts. Backend only.
- Package manager is bun. Use `bun add`, `bun add -d`, `bunx`.
- Tests must be meaningful (section 11). Never claim success from tests that do not exercise real behavior. If real credentials are needed for an honest test, ask the user for them (a dedicated R2 test bucket and token) or state clearly what remains unverified.
- Never print secrets. Never commit `.env`.

## 1. Targeted discovery (keep it short)

Run these searches, then write a five-line integration map in your reply before coding. Do not open more files than needed.

1. Versions and module system: read `package.json` for `@nestjs/core` (11 or 12), `type` field (CJS or ESM), `tsconfig` module setting. Do not migrate the project.
2. HTTP adapter: grep for `@nestjs/platform-express` or `@nestjs/platform-fastify`. Express uses multer through `FileInterceptor`. Fastify needs `@fastify/multipart` instead; adapt section 7.
3. Persistence: identify the ORM or query layer (TypeORM, Prisma, Drizzle, or raw SQL), the migration tool, and the transaction pattern already used. Identify the users table primary key type (needed for `created_by`).
4. Existing upload or storage code: grep for `FileInterceptor`, `multer`, `S3Client`, `cloudinary`, `uploads`, `diskStorage`. Decide replace versus wrap; do not leave two upload systems for the same feature.
5. Where images are needed: grep entities, schema and DTOs for `avatar`, `photo`, `foto`, `gambar`, `image`, `logo`, `thumbnail`, `attachment`, `url` columns that hold images. Output the list of features and the profile (file 02, section 5) each should use.
6. Auth and config: find the auth guard, role guard, and the config module (for example `@nestjs/config`) and how environment variables are validated.

## 2. Human prerequisites checkpoint (the user does these; you verify)

Do not proceed to integration tests until the user confirms each item. Provide the exact commands and dashboard paths; never ask for secrets in chat.

1. Cloudflare account has R2 enabled (a payment method may be requested by Cloudflare; the free allowance still applies and overage would be billed).
2. Create buckets: `<app>-media-public`, `<app>-media-private`, and `<app>-media-test` for integration tests (buckets can be created in the dashboard or with `bunx wrangler r2 bucket create <name>` after `bunx wrangler login`).
3. Public bucket: connect a custom domain (dashboard -> R2 -> bucket -> Settings -> Custom Domains). The domain must be a zone in the same Cloudflare account. Leave the r2.dev development URL disabled. Private and test buckets stay non-public.
4. Create three Account API tokens (R2 -> Manage R2 API Tokens), each `Object Read & Write` scoped to exactly one bucket. Copy Access Key ID and Secret Access Key into the local `.env` (and the deployment secret store). Note the Cloudflare Account ID.
5. Test bucket hygiene: add a 1-day expiry lifecycle rule to the test bucket (file 01, section 10).
6. Confirm placeholder policy values with the user: per-owner byte quota, upload rate limit, profile list, and whether `private_attachment` is needed.

## 3. Dependencies

```bash
bun add @aws-sdk/client-s3 @aws-sdk/s3-request-presigner sharp @nestjs/throttler @nestjs/schedule
bun add -d @types/multer
```

- Skip any package already present. Express projects already have multer through `@nestjs/platform-express`.
- Do not pin versions from memory. After install, read the resolved versions and mention them in the final report.
- sharp ships prebuilt binaries. If the deployment image is Alpine or a restricted container, confirm sharp installs there (run a real decode in that environment).
- Validate the throttler and schedule APIs against the installed versions' documentation before writing code; their decorator signatures change between major versions.

## 4. Module layout

```
src/media/
  media.module.ts
  domain/
    media-types.ts
    upload-profiles.ts
    media-error.ts
  application/
    ports/
      object-storage.port.ts
      image-processor.port.ts
      media-asset.repository.port.ts
      usage-meter.port.ts
    budget-guard.service.ts
    upload-image.use-case.ts
    attach-asset.use-case.ts
    detach-asset.use-case.ts
    resolve-private-url.use-case.ts
    reap-orphans.use-case.ts
  infrastructure/
    r2-object-storage.adapter.ts
    sharp-image-processor.adapter.ts
    media-asset.repository.ts
    usage-meter.repository.ts
    media.config.ts
  presentation/
    media.controller.ts
    media-error.filter.ts
    media-usage.controller.ts
    reaper.scheduler.ts
```

Adapt file and folder naming to the project's existing convention if it differs. Bind ports to adapters in `media.module.ts` with Nest providers. Export only the use cases that domain modules need: `AttachAssetUseCase`, `DetachAssetUseCase`, `ResolvePrivateUrlUseCase`, and a `PublicUrlBuilder` helper.

## 5. Configuration

Environment variables (validate at startup with the project's existing validation; fail fast on missing or invalid values):

| Variable | Default | Meaning |
| --- | --- | --- |
| `R2_ACCOUNT_ID` | none | Cloudflare account id |
| `R2_PUBLIC_BUCKET` | none | Public bucket name |
| `R2_PUBLIC_ACCESS_KEY_ID` | none | Token scoped to the public bucket |
| `R2_PUBLIC_SECRET_ACCESS_KEY` | none | Secret for the public token |
| `R2_PRIVATE_BUCKET` | none | Private bucket name |
| `R2_PRIVATE_ACCESS_KEY_ID` | none | Token scoped to the private bucket |
| `R2_PRIVATE_SECRET_ACCESS_KEY` | none | Secret for the private token |
| `MEDIA_PUBLIC_BASE_URL` | none | Custom domain base, for example `https://media.example.com` (no trailing slash) |
| `MEDIA_MAX_INPUT_BYTES` | 10485760 | Upload size cap |
| `MEDIA_MAX_INPUT_PIXELS` | 50000000 | Decode pixel cap |
| `MEDIA_PROCESS_CONCURRENCY` | 2 | Parallel image processing |
| `MEDIA_STORAGE_CEILING_BYTES` | 10000000000 | Storage ceiling for the guard |
| `MEDIA_CLASS_A_MONTHLY_CEILING` | 1000000 | Class A ceiling per UTC month |
| `MEDIA_CONSERVE_RATIO` | 0.7 | Enter CONSERVE at or above |
| `MEDIA_BLOCK_RATIO` | 0.9 | Enter BLOCKED at or above |
| `MEDIA_OWNER_MAX_BYTES` | 104857600 | Per-uploader stored bytes (confirm with user) |
| `MEDIA_UPLOADS_PER_MINUTE` | 20 | Per-user rate limit (confirm with user) |
| `MEDIA_PRIVATE_URL_TTL_SECONDS` | 300 | Presigned GET TTL, hard maximum 900 |
| `MEDIA_REAPER_GRACE_HOURS` | 24 | READY orphan grace |
| `MEDIA_PENDING_TTL_MINUTES` | 60 | PENDING expiry |

Add all keys (without values) to `.env.example`. Typed config object exposed through one injectable class; no `process.env` reads outside `media.config.ts`.

## 6. Data model

PostgreSQL reference DDL. Translate to the project's migration tool; match the users primary key type for `created_by`.

```sql
CREATE TYPE media_visibility AS ENUM ('PUBLIC', 'PRIVATE');
CREATE TYPE media_status AS ENUM ('PENDING', 'READY');

CREATE TABLE media_asset (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visibility media_visibility NOT NULL,
  storage_key text NOT NULL UNIQUE,
  content_hash char(64),
  mime_type text NOT NULL,
  bytes integer NOT NULL CHECK (bytes > 0),
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  profile text NOT NULL,
  status media_status NOT NULL,
  ref_count integer NOT NULL DEFAULT 0 CHECK (ref_count >= 0),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_touched_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX media_asset_public_hash_uq
  ON media_asset (content_hash)
  WHERE visibility = 'PUBLIC' AND content_hash IS NOT NULL;

CREATE INDEX media_asset_reap_idx ON media_asset (status, ref_count, last_touched_at);
CREATE INDEX media_asset_owner_idx ON media_asset (created_by) WHERE status = 'READY';

CREATE TABLE media_usage_month (
  month char(7) PRIMARY KEY,
  class_a_ops integer NOT NULL DEFAULT 0,
  class_b_ops integer NOT NULL DEFAULT 0
);
```

Domain tables: replace image URL string columns with `<name>_asset_id uuid REFERENCES media_asset(id)`. Keep legacy URL columns until the user decides on backfill; do not mass-migrate existing images unless asked. API responses still expose the old field names (for example `avatarUrl`) computed from the asset, so clients do not break.

Storage keys:

- PUBLIC: `img/{hash[0..1]}/{hash}.webp` (first two hex chars as a shard prefix).
- PRIVATE: `img/{uuid}.webp`.

## 7. Core contracts

Domain types (`domain/media-types.ts`):

```ts
export type MediaVisibility = 'PUBLIC' | 'PRIVATE';
export type MediaStatus = 'PENDING' | 'READY';
export type BudgetState = 'NORMAL' | 'CONSERVE' | 'BLOCKED';
export type UploadProfileName = 'avatar' | 'content' | 'private_attachment';

export interface ProcessingParams {
  width: number;
  height: number;
  fit: 'cover' | 'inside';
  quality: number;
}

export interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
  bytes: number;
  mimeType: 'image/webp';
}
```

Profiles (`domain/upload-profiles.ts`), values from file 02, section 5:

```ts
export const UPLOAD_PROFILES = {
  avatar: {
    visibility: 'PUBLIC',
    normal: { width: 512, height: 512, fit: 'cover', quality: 80 },
    conserve: { width: 384, height: 384, fit: 'cover', quality: 72 },
  },
  content: {
    visibility: 'PUBLIC',
    normal: { width: 1600, height: 1600, fit: 'inside', quality: 80 },
    conserve: { width: 1280, height: 1280, fit: 'inside', quality: 72 },
  },
  private_attachment: {
    visibility: 'PRIVATE',
    normal: { width: 2000, height: 2000, fit: 'inside', quality: 85 },
    conserve: { width: 1600, height: 1600, fit: 'inside', quality: 80 },
  },
} as const;
```

Ports:

```ts
export interface ImageProcessorPort {
  process(input: Buffer, params: ProcessingParams): Promise<ProcessedImage>;
}

export interface ObjectStoragePort {
  put(input: {
    visibility: MediaVisibility;
    key: string;
    body: Buffer;
    contentType: string;
    cacheControl: string;
  }): Promise<void>;
  remove(input: { visibility: MediaVisibility; key: string }): Promise<void>;
  presignGet(input: { key: string; expiresInSeconds: number }): Promise<string>;
}

export interface UsageMeterPort {
  recordClassA(): Promise<void>;
  recordClassB(): Promise<void>;
  classAThisMonth(): Promise<number>;
}
```

The repository port covers: `touchPublicByHash`, `insertPending` (returns null on hash conflict), `findById`, `markReady`, `deleteById`, `sumBytes`, `sumBytesByOwner`, `incrementRef`, `decrementRef`, and `lockReapable(limit)`. Operations that participate in domain transactions accept the project's existing transaction handle; do not invent a new unit-of-work abstraction if one exists.

### 7.1 Image processor adapter (sharp)

Behavior, in order:

1. `sharp(input, { limitInputPixels })` then `metadata()`.
2. Reject by metadata: unsupported `format` (allow `jpeg`, `png`, `webp`, and `heif` only when `compression === 'av1'`); `pages > 1`; `width * height` above the cap. Throw `MediaError` codes from file 02, section 11. Metadata or decode failures map to `IMAGE_UNREADABLE`.
3. Pipeline: `.rotate().resize({ width, height, fit, withoutEnlargement: true }).webp({ quality, effort: 4 }).toBuffer({ resolveWithObject: true })`.
4. Do not call `withMetadata`. Output must carry no EXIF.
5. Guard concurrency with a small semaphore sized by `MEDIA_PROCESS_CONCURRENCY`. At module init call `sharp.cache(false)` and set `sharp.concurrency` from config.

For `avatar` with `fit: 'cover'` both dimensions apply. For `inside` profiles `width` and `height` are the bounding box (max edge).

### 7.2 R2 storage adapter

- Build two `S3Client` instances (public and private) with the exact configuration from file 01, section 5 (`region: 'auto'`, account endpoint, `WHEN_REQUIRED` checksum options).
- `put`: call `PutObjectCommand` with `ContentType`, `CacheControl` and `ContentLength`; call `usageMeter.recordClassA()` before the request.
- `remove`: `DeleteObjectCommand`; not metered (free operation).
- `presignGet`: `getSignedUrl` on the private client; clamp the TTL to the configured maximum.
- Map SDK failures to one internal `MediaStorageUnavailable` error; never leak SDK messages to clients.

### 7.3 Budget guard service

```ts
evaluate(): Promise<{
  state: BudgetState;
  storageBytes: number;
  classAOps: number;
}>
```

- `storageBytes` from `sumBytes()`, `classAOps` from `usageMeter.classAThisMonth()`; cache the result for 60 seconds in memory.
- Ratios against `MEDIA_STORAGE_CEILING_BYTES` and `MEDIA_CLASS_A_MONTHLY_CEILING`. State is the worst of the two using `MEDIA_CONSERVE_RATIO` and `MEDIA_BLOCK_RATIO`.
- `paramsFor(profile, state)` returns normal or conserve parameters.
- Emit a structured warning log when state is CONSERVE or BLOCKED, at most once per cache window.

### 7.4 Upload use case

Input: `{ buffer, profile, requesterId }`. Output: `{ assetId, visibility, width, height, bytes, url? }` (`url` only for PUBLIC).

1. Resolve profile definition. Evaluate the budget guard. If BLOCKED throw `MEDIA_STORAGE_FULL`.
2. Check per-owner quota with `sumBytesByOwner(requesterId)`; if the sum is at or above `MEDIA_OWNER_MAX_BYTES` throw `MEDIA_OWNER_QUOTA_EXCEEDED`.
3. Process the image with the parameters for the current budget state.
4. PRIVATE profile: key is `img/{uuid}.webp`; insert a PENDING row; `put`; mark READY; return. On `put` failure delete the PENDING row and rethrow.
5. PUBLIC profile: compute SHA-256 of the processed buffer, then:
   1. `touchPublicByHash(hash)`. If it returns a READY row, return it. No R2 operation was made.
   2. `insertPending(...)` with `ON CONFLICT DO NOTHING`. If a row was inserted: `put` then `markReady`; on `put` failure delete the row and rethrow.
   3. If no row was inserted (a concurrent request owns the hash): poll `touchPublicByHash` up to 5 times with 200 ms spacing. If it becomes READY return it. If the pending row disappeared, restart from step 5.1 once. Otherwise throw `MEDIA_UPLOAD_CONFLICT`.
6. Log one structured event: `{ event: 'media.upload', profile, inputBytes, outputBytes, durationMs, dedup, budgetState, outcome }`.

The deduplicated path and the new-object path both return the same shape, so callers cannot tell them apart.

### 7.5 Attach and detach

```ts
attach(tx, { assetId, requesterId, expectedProfile }): Promise<MediaAsset>
detach(tx, { assetId }): Promise<void>
```

- `attach` verifies in one query: the asset exists, is READY, its `profile` equals `expectedProfile`, and, for PRIVATE assets only, `created_by` equals the requester. PUBLIC assets skip the ownership check because a deduplicated upload returns the first uploader's asset to every later uploader of identical bytes. Otherwise throw `MEDIA_ASSET_NOT_FOUND` or `MEDIA_ASSET_NOT_ATTACHABLE`. Then `ref_count = ref_count + 1` and `last_touched_at = now()`.
- `detach` does `ref_count = ref_count - 1` guarded by `ref_count > 0`, then `last_touched_at = now()`. It never deletes the object; the reaper does.
- Both run inside the calling domain transaction, so the domain row and the reference count commit together.

### 7.6 Private URL resolution

`ResolvePrivateUrlUseCase.execute(assetId): Promise<{ url: string; expiresAt: Date }>` requires a PRIVATE READY asset and returns a presigned GET with `MEDIA_PRIVATE_URL_TTL_SECONDS`. It performs no authorization of its own. The calling domain feature must authorize first. Do not add a public HTTP endpoint that exposes it directly.

### 7.7 Public URL builder

`PublicUrlBuilder.fromKey(key)` returns `${MEDIA_PUBLIC_BASE_URL}/${key}`. Domain DTO mappers call it. URLs are never stored.

### 7.8 Reaper

Daily at 03:00 Asia/Jakarta (scheduler class with the schedule decorator and explicit time zone). Loop in batches of 100 until a batch comes back empty. Each batch runs in one transaction:

```sql
SELECT id, visibility, storage_key
FROM media_asset
WHERE (status = 'READY' AND ref_count = 0
       AND last_touched_at < now() - make_interval(hours => $1))
   OR (status = 'PENDING'
       AND created_at < now() - make_interval(mins => $2))
ORDER BY created_at
LIMIT 100
FOR UPDATE SKIP LOCKED
```

For each locked row: `objectStorage.remove(...)` first (idempotent; deleting a missing key succeeds), then delete the row. Commit per batch. The dedup path updates rows with `UPDATE ... RETURNING`, which blocks on a locked row and returns nothing once the row is gone, so a deleted asset is never handed to a client. Log `{ event: 'media.reaper', deletedCount }`.

## 8. Presentation layer

Controller `POST /media/images` (auth guard required; use the project's guard):

- Multipart field `file`, form field `profile` (validate against `UploadProfileName`).
- Interceptor: memory storage, `limits: { fileSize: MEDIA_MAX_INPUT_BYTES, files: 1, fields: 4 }`. Multer's size error must surface as `IMAGE_TOO_LARGE` (413) through the exception filter. On Fastify use `@fastify/multipart` with equivalent limits.
- Rate limit by authenticated user id, `MEDIA_UPLOADS_PER_MINUTE`; map throttling to `MEDIA_RATE_LIMITED` (429).
- Response `201`: `{ assetId, visibility, width, height, bytes, url }` (`url` omitted for PRIVATE).
- Authorization of which roles may use which profile: reuse the project's role guard; ask the user if the mapping is not obvious.

`MediaErrorFilter` maps `MediaError` (code, HTTP status) to `{ code, message }` using the table in file 02, section 11. Unknown errors are not leaked: respond with the project's generic 500 shape and log details server-side.

`GET /media/usage` (admin role only): returns `{ month, state, storageBytes, storageCeilingBytes, classAOps, classACeiling }` for operators.

## 9. Client contract (hand this to the Flutter and Next.js owners)

Upload:

```
POST /media/images
Content-Type: multipart/form-data
file: <binary>
profile: avatar | content | private_attachment

201 { "assetId": "uuid", "visibility": "PUBLIC", "width": 512, "height": 512, "bytes": 41234, "url": "https://media.example.com/img/ab/ab12....webp" }
```

Then the client sends `assetId` to the owning feature's endpoint (for example `PATCH /users/me` with `avatarAssetId`). That endpoint attaches the asset in a transaction. Errors use `{ code, message }` with the codes in file 02, section 11; clients branch on `code` and display `message`.

Notes for clients: output is always WebP; send JPEG, PNG or WebP (convert HEIC to JPEG on iOS); keep displayed URLs as received and do not construct them; private assets are returned by the owning feature as `{ url, expiresAt }` and must be refetched after expiry.

## 10. Implementation order

1. Discovery map and user confirmations (sections 1 and 2).
2. Dependencies, config class, `.env.example` (sections 3 and 5).
3. Migration for `media_asset` and `media_usage_month` (section 6).
4. Domain types, profiles, errors, ports.
5. Adapters: sharp, R2, repositories, usage meter.
6. Budget guard and use cases.
7. Controller, filter, usage endpoint, scheduler.
8. Wire one feature end to end first (the avatar is the simplest). Prove the full path before touching others.
9. Tests (section 11). Fix findings.
10. Migrate remaining image features one at a time, each with attach and detach in its transaction.
11. Final report (section 12).

## 11. Test plan (meaningful behavior only)

Do not test colors, layout, or cosmetic output. Do not claim a guarantee a test does not give. Build fixtures at test time with sharp (for example a 4000x3000 JPEG, a 100x50 JPEG with an EXIF orientation tag, a 6000x6000 PNG above the pixel cap, a polyglot JPEG with trailing script bytes, a tiny image, an animated WebP, a GIF, an SVG, random bytes). For HEIC with HEVC, ask the user for a real iPhone sample; if unavailable, say it is unverified.

Unit tests, image processor:

- Output is WebP, within the profile bounding box, and never larger than the input dimensions (no upscaling).
- Output has no EXIF or GPS metadata even when the input has them.
- EXIF orientation is applied (a 100x50 input with orientation 6 yields 50x100).
- Pixel cap, GIF, SVG, animated WebP, HEVC HEIC, random bytes are rejected with the specific codes.
- A polyglot input yields output without the trailing bytes.
- `avatar` yields exactly 512x512 from a non-square input.

Unit tests, budget guard:

- With fixtures at 69%, 70%, 89%, 90% of each ceiling the state is NORMAL, CONSERVE, CONSERVE, BLOCKED respectively; the worse of the two ratios wins; conserve parameters are returned in CONSERVE.

Integration tests (real PostgreSQL and the real R2 test bucket; need user-provided credentials; if absent, report "not verified against R2"):

- Upload then `HeadObject`: key exists, `Content-Type` is `image/webp`, `Cache-Control` equals the immutable value, size equals the response `bytes`.
- Same bytes uploaded twice: one asset row, same asset id, and the usage meter shows exactly one Class A increment.
- Ten parallel uploads of identical bytes: one row, one object, all callers receive the same asset id (no `MEDIA_UPLOAD_CONFLICT` unless the poll budget is exceeded; document the observed behavior).
- Private flow: presigned GET returns 200 with image bytes; the same URL after TTL returns 403. This test also guards the checksum configuration against SDK upgrades.
- Public delivery (only if the custom domain is live): second request to the public URL shows `cf-cache-status: HIT`.
- Attach and detach: `ref_count` never goes negative; double detach is safe; attaching a PRIVATE asset uploaded by another user is rejected; attaching a PUBLIC asset returned by a dedup hit to a different user succeeds; attach with the wrong profile is rejected.
- Reaper: a READY asset with `ref_count = 0` and an old `last_touched_at` is removed from the database and `HeadObject` returns 404; an asset with `ref_count > 0` is untouched; a stale PENDING row is removed; a fresh orphan within the grace period survives.
- Dedup versus reaper race: concurrent dedup upload and reaper on the same hash never returns an asset id whose row or object is missing.
- Limits: 10 MiB plus one byte returns 413 `IMAGE_TOO_LARGE`; unsupported format returns 415; BLOCKED state returns 503 `MEDIA_STORAGE_FULL` and performs no R2 call; owner quota returns 403; rate limit returns 429.
- Error contract: every code maps to the status and Indonesian message in file 02, section 11.

Cleanup: tests delete the objects and rows they create. The test bucket's 1-day lifecycle rule is a backstop, not the cleanup strategy.

## 12. Definition of done and final report

Done means all of the following are true:

- Migration applied; the first feature (avatar) works end to end through the real R2 bucket.
- Budget guard enforced; verified by test at the thresholds, and BLOCKED verified to perform zero R2 calls.
- No file exceeds 500 lines; no comments; no emojis; no `process.env` outside the config class.
- No secrets in the repository or logs.
- `.env.example` updated.

Final report to the user (short, no recap of steps) must state:

- What was verified against real R2, and what was not (and why).
- Installed versions of NestJS, `@aws-sdk/client-s3`, sharp.
- Which features were migrated and which remain on legacy URL columns.
- The measured average output size per profile after tests, and the resulting capacity estimate versus the planning table in file 02.
- Any values the user still needs to confirm (owner quota, rate limit, role-to-profile mapping).
- Remaining operational tasks for the user (custom domain verification, monitoring the Cloudflare dashboard for true Class B usage).
