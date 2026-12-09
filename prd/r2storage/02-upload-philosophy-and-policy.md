# 02 - Image Upload Philosophy and Policy (R2 Free Tier)

Audience: AI coding agent. Prerequisite: read 01-r2-platform-reference.md first.
This file defines why the system is shaped the way it is, and the concrete policy values (formats, preprocessing, quotas, budget). File 03 turns this into NestJS code structure.

## 1. The core insight

On the R2 free tier the three resources are not equally scarce:

| Resource | Allowance | Realistic bottleneck? |
| --- | --- | --- |
| Stored bytes | 10 GB | Yes, this binds first |
| Class A (writes) | 1 M per month | No. One write per new image means hundreds of thousands of images per month before it matters |
| Class B (reads) | 10 M per month | Rarely. Public reads are absorbed by Cloudflare's edge cache; only private presigned reads hit R2 |
| Egress | unlimited and free | Never |

Therefore the whole design optimizes, in this order:

1. Bytes per image (preprocessing, one variant, WebP, no metadata).
2. Bytes per distinct image (deduplicate identical content, delete orphans).
3. Writes per image (one PutObject, none on a duplicate).
4. Reads that reach R2 (immutable cacheable URLs, custom domain for public images).

Because there is no hard billing cap, a fifth rule sits above all of them: the application refuses uploads before the allowance is exhausted (section 6).

## 2. Principles

1. The backend is the single authority. Clients are untrusted. Clients may downscale before sending to save mobile bandwidth, but the server re-validates and re-encodes everything.
2. Re-encode always, never pass through. Re-encoding is simultaneously the compression step and the security boundary (strips metadata, kills polyglot and trailing payloads, normalizes format).
3. Immutable objects. Public keys are derived from the hash of the processed bytes. An object is never overwritten, so it can be cached for a year, deduplicated, and never hits the one-write-per-second-per-key limit.
4. Store keys, not URLs. URLs are computed at read time from the key (public base URL, or a presigned URL). Changing domain or bucket never needs a data migration.
5. Public and private are different buckets. Public images are served through a custom domain with edge caching. Private images are never public and are served only through short-lived presigned URLs issued after the owning feature authorizes the request.
6. The database is the inventory. Never call ListObjects (Class A) to find out what exists. The `media_asset` table is the source of truth for existence, size, and reference counts.
7. Deletes are free, so reclaim eagerly. Orphans are removed by a scheduled reaper.
8. Keep v1 small. One normalized variant per profile. No queue, no worker, no transformation-on-read. Synchronous processing with a concurrency cap is enough at this scale. Add complexity only when measured numbers demand it.
9. Be honest about what is measured. Capacity figures in this file are planning estimates. After rollout, replace them with measured percentiles from the database.

## 3. Upload path decision

| Path | Flow | Verdict on free tier |
| --- | --- | --- |
| A. Proxied (default) | Client -> NestJS multipart -> sharp -> PutObject | Chosen. Server enforces format and size policy before a single byte is stored; duplicates cost zero writes |
| B. Direct presigned PUT | Client -> R2 directly, then confirm | Not recommended. Raw unprocessed bytes land in R2 (wasted storage), then the server must GetObject (Class B) and PutObject the processed copy (Class A) and delete the raw one. It doubles operations and storage churn |

Path B is acceptable only for non-image large files, which are out of scope here. If it is ever needed for images, the contract is: presigned PUT into a `staging/` prefix with a lifecycle rule expiring after 1 day, Content-Type restricted at signing, then a confirm endpoint that downloads, processes, stores the final object and deletes the staging object. Do not build this in v1.

Client guidance (for Flutter and Next.js owners; the backend does not depend on it):

- Send JPEG, PNG, or WebP. On iOS ensure the picker returns JPEG instead of HEIC (HEVC HEIC is rejected, see section 4).
- Downscaling to roughly the profile's maximum edge before upload is welcome (saves mobile data) but is never trusted.

## 4. Format policy

Input validation is by content, never by extension or the client's Content-Type.

| Input | Decision |
| --- | --- |
| JPEG, PNG, WebP (static) | Accept |
| AVIF (AV1) | Accept (prebuilt sharp decodes it) |
| HEIC/HEIF with HEVC | Reject with `IMAGE_FORMAT_UNSUPPORTED` (prebuilt sharp cannot decode it; clients convert to JPEG) |
| Animated WebP, GIF | Reject (animation multiplies bytes; v1 is static images only) |
| SVG | Reject (script injection vector) |
| TIFF, BMP, PDF, anything else | Reject |
| Corrupt or undecodable bytes | Reject with `IMAGE_UNREADABLE` |

Output format: WebP, always, lossy, with alpha preserved when present.

Why WebP and not AVIF: AVIF is smaller but costs far more CPU per encode, and Flutter's native decoding is dependable for WebP on Android and iOS and for all current browsers. WebP gives most of the saving with uniform client support. Revisit AVIF only if measured storage pressure justifies the encode cost and every client is confirmed to render it.

## 5. Preprocessing policy

Pipeline, in this exact order:

1. Reject if input bytes exceed the cap (default 10 MiB) before buffering more than needed (multer limit).
2. Read metadata without decoding pixels. Apply the format table above. Reject if `width * height` exceeds the pixel cap (default 50,000,000; protects against decompression bombs; enforce with sharp's `limitInputPixels` as well).
3. Auto-orient from EXIF (`rotate()` with no arguments), then discard all metadata (default behavior; do not call `withMetadata`). This removes GPS location and camera identifiers (a privacy requirement) and saves bytes.
4. Resize according to the profile (never enlarge small images).
5. Encode WebP at the profile quality.
6. Hash the output bytes with SHA-256. For public profiles, the hash is the identity and dedup key.

Profiles (single variant each). Adapt the list to features actually found in the codebase; delete unused profiles instead of keeping them.

| Profile | Visibility | Normal mode | Conserve mode (section 6) | Notes |
| --- | --- | --- | --- | --- |
| `avatar` | Public | 512x512, cover crop, WebP q80 | 384x384, q72 | One per owner; replacing detaches the old asset |
| `content` | Public | max edge 1600, inside fit, q80 | max edge 1280, q72 | General photos and gallery |
| `private_attachment` | Private | max edge 2000, inside fit, q85 | max edge 1600, q80 | Sensitive or document-like images. Higher quality preserves legibility of text. No cross-owner dedup |

Concurrency and memory:

- Process at most N images at once (default 2) with a semaphore. A 50 MP decode can use several hundred MB.
- Disable sharp's operation cache (`sharp.cache(false)`) and set a bounded thread count (`sharp.concurrency(...)`) from configuration.
- Hold inputs in memory only (multer memory storage, 10 MiB cap). Never write user uploads to disk.

Planning estimates (assumptions, to be replaced by measurement):

| Profile | Assumed average output | Images per 7 GB (conserve threshold) |
| --- | --- | --- |
| `avatar` | 40 KB | about 175,000 |
| `content` | 200 KB | about 35,000 |
| `private_attachment` | 300 KB | about 23,000 |

Formula: capacity = usable_bytes / average_output_bytes. After the first weeks, compute real averages and p95 per profile from `media_asset.bytes` and adjust profile parameters accordingly. Prefer lowering `maxEdge` or quality over refusing users.

## 6. Budget guard policy

Because Cloudflare will bill overage instead of stopping, the app is the circuit breaker.

Tracked values:

- Stored bytes: `SUM(bytes)` over `media_asset` (all statuses). Cache the result for about 60 seconds.
- Class A operations: counted by the storage adapter in `media_usage_month` for the current UTC month (increment before each PutObject, List, Copy or multipart call; deletes are free and not counted).
- Class B operations: counted only for backend-originated reads (HeadObject and GetObject calls made by the app). Reads served by the edge cache or by clients using presigned URLs are invisible to the backend. Use the Cloudflare dashboard analytics for the true figure. Do not present the backend counter as authoritative.

States (evaluate both ratios; the worst wins):

| State | Condition | Behavior |
| --- | --- | --- |
| NORMAL | below 70% of either ceiling | Normal-mode profile parameters |
| CONSERVE | 70% to under 90% | Use conserve-mode parameters; log a warning each evaluation window |
| BLOCKED | 90% or more | Reject new uploads with `MEDIA_STORAGE_FULL`; deletes and reads continue |

Ceilings (configuration, defaults): storage 10,000,000,000 bytes (decimal GB, the conservative reading); Class A 1,000,000 per month. The ceiling variables must be easy to change if Cloudflare's allowance changes.

On BLOCKED, surface it to operators (admin usage endpoint, structured log with a stable event name) so the owner can free space, tighten profiles, or consciously move to paid usage.

Per-owner quota (abuse control, independent of the global guard):

- Maximum stored bytes per uploader (default 100 MiB, `created_by` attribution) and an upload rate limit (default 20 uploads per minute per authenticated user). Values are placeholders; the agent must ask the user to confirm them.
- Deduplicated uploads create no new asset row and therefore consume no owner quota.

## 7. Deduplication policy

- Public assets: global dedup on the SHA-256 of the processed bytes. A duplicate upload returns the existing asset with zero R2 operations.
- Private assets: no dedup. Keys are random UUIDs. Cross-owner dedup of private content would leak whether someone else uploaded the same file (an existence oracle).
- Reference counting: `ref_count` tracks how many domain rows point at an asset. Domain code attaches and detaches inside its own database transaction. An asset with `ref_count = 0` that has not been touched for 24 hours is reclaimed by the reaper.

## 8. Lifecycle and cleanup policy

- Upload is two steps: upload returns an asset id; the domain feature then attaches it (for example sets the avatar). The 24-hour grace covers the gap between the two steps.
- The reaper runs daily (03:00 Asia/Jakarta) in small batches, row-locked (`FOR UPDATE SKIP LOCKED`), and removes:
  - READY assets with `ref_count = 0` and `last_touched_at` older than 24 hours.
  - PENDING assets older than 1 hour (an upload that crashed between row creation and storage).
- Reaping deletes the R2 object first (free operation), then the row, inside the same locked transaction, so a concurrent dedup hit cannot be handed an asset that is about to disappear.
- Bucket lifecycle rules are not used for production images. The application owns deletion. The default 7-day incomplete-multipart rule is left as is. A dedicated test bucket may get a 1-day expiry rule (file 01, section 10).

## 9. Delivery policy

- Public objects are stored with `Content-Type: image/webp` and `Cache-Control: public, max-age=31536000, immutable`. They are served from the custom domain, never from r2.dev in production. Confirm `cf-cache-status: HIT` on repeat requests.
- Private objects are served by presigned GET with a short TTL (default 300 seconds, hard maximum 900). The media module never exposes a generic "give me a URL for any asset id" endpoint. Each domain feature authorizes the request first (it knows who may see what) and then asks the media module for a presigned URL. This prevents insecure direct object reference bugs.
- API responses keep the existing field shapes where possible (for example `avatarUrl` stays a string, now computed server-side) so Flutter and Next.js clients need no change.

## 10. Security policy

- Authentication is mandatory on every upload endpoint, with the project's existing guard.
- One R2 API token per bucket, scoped to that bucket with `Object Read & Write`. Tokens come from environment variables validated at startup. Provide `.env.example` entries without values.
- Never log credentials, presigned URLs, or raw upload bytes. Log sizes, profile, outcome, duration, and budget state.
- Apply the checksum client configuration from file 01, section 5.
- R2 CORS is configured only if a browser script reads R2 URLs cross-origin. It is not needed for the proxied path.

## 11. Error vocabulary

Internal codes are stable English identifiers used by clients for branching. User-facing messages are Indonesian and must not leak internals. Status values are unambiguous: asset status is only `PENDING` or `READY`; budget state is only `NORMAL`, `CONSERVE` or `BLOCKED`.

| Code | HTTP | Message shown to user (Indonesian) |
| --- | --- | --- |
| `IMAGE_TOO_LARGE` | 413 | Ukuran gambar melebihi batas {MAX_MB} MB. |
| `IMAGE_FORMAT_UNSUPPORTED` | 415 | Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP. |
| `IMAGE_UNREADABLE` | 422 | Gambar rusak atau tidak bisa dibaca. |
| `IMAGE_RESOLUTION_TOO_HIGH` | 422 | Resolusi gambar terlalu besar. |
| `MEDIA_OWNER_QUOTA_EXCEEDED` | 403 | Kuota penyimpanan gambar sudah penuh. |
| `MEDIA_STORAGE_FULL` | 503 | Penyimpanan sedang penuh. Coba lagi nanti. |
| `MEDIA_RATE_LIMITED` | 429 | Terlalu banyak unggahan. Coba lagi sebentar. |
| `MEDIA_UPLOAD_CONFLICT` | 409 | Gambar serupa sedang diproses. Coba lagi. |
| `MEDIA_ASSET_NOT_FOUND` | 404 | Gambar tidak ditemukan. |
| `MEDIA_ASSET_NOT_ATTACHABLE` | 409 | Gambar tidak bisa dipakai di sini. |

Response error body shape: `{ "code": "<CODE>", "message": "<Indonesian text>" }`. Messages containing numbers are built from configuration, never hardcoded.

## 12. Alternatives considered and rejected for v1

| Alternative | Why not now |
| --- | --- |
| Presigned direct upload | Raw bytes waste storage; doubles operations (section 3) |
| AVIF output | Higher CPU per encode; less uniform client support |
| Multiple stored variants (thumbnail, medium, large) | Each variant adds bytes and a Class A write. One variant plus client-side decode downscaling (Flutter `cacheWidth`, Next.js image handling) is enough. Cloudflare Images transformations (free allowance for unique transformations) are the first upgrade path if thumbnails are needed |
| Worker or queue based processing | Extra moving parts without a measured need |
| Cloudflare Worker in front of R2 for upload | The backend already authenticates users; a Worker duplicates auth |
| Mounting R2 as a filesystem or using MinIO for tests | Does not reproduce R2 quirks (checksums, presigned behavior). Integration tests use a real R2 test bucket |
| Generic public presign endpoint for private assets | Insecure direct object reference risk (section 9) |
