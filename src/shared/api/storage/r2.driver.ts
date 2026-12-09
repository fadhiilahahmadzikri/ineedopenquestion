import 'server-only';
import { AwsClient } from 'aws4fetch';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { SignedUploadInstruction, StorageMediaKind } from './contracts';
import type { HeadObjectResult, StorageDriver, StoredObjectSummary } from './ports';

const DEFAULT_SIGNED_URL_TTL_SECONDS = 300;
const REQUEST_TIMEOUT_MS = 20_000;
const DELETE_CONCURRENCY = 10;

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  audioBucket: string;
  imagesBucket: string;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function encodeObjectKey(key: string): string {
  return key
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function extractXmlTag(block: string, tag: string): string | null {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(block);
  return match?.[1] ? decodeXmlEntities(match[1].trim()) : null;
}

function parseListObjectsV2Xml(xml: string): {
  items: StoredObjectSummary[];
  nextToken: string | null;
} {
  const items: StoredObjectSummary[] = [];
  const contentsRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
  let match: RegExpExecArray | null;

  while ((match = contentsRegex.exec(xml)) !== null) {
    const block = match[1] ?? '';
    const key = extractXmlTag(block, 'Key');
    if (!key) continue;
    const sizeRaw = extractXmlTag(block, 'Size');
    const modifiedRaw = extractXmlTag(block, 'LastModified');
    const parsedSize = sizeRaw ? Number.parseInt(sizeRaw, 10) : 0;
    const parsedTime = modifiedRaw ? Date.parse(modifiedRaw) : Date.now();
    items.push({
      key,
      sizeBytes: Number.isFinite(parsedSize) ? parsedSize : 0,
      lastModifiedMs: Number.isFinite(parsedTime) ? parsedTime : Date.now(),
    });
  }

  const truncated = extractXmlTag(xml, 'IsTruncated') === 'true';
  const nextToken = truncated ? extractXmlTag(xml, 'NextContinuationToken') : null;
  return { items, nextToken };
}

export class R2StorageDriver implements StorageDriver {
  readonly id = 'r2' as const;
  private cachedClientKey: string | null = null;
  private cachedClient: AwsClient | null = null;

  getMissingConfigKeys(): string[] {
    const env = getServerEnv();
    const missing: string[] = [];
    if (!env.R2_ACCOUNT_ID) missing.push('R2_ACCOUNT_ID');
    if (!env.R2_ACCESS_KEY_ID) missing.push('R2_ACCESS_KEY_ID');
    if (!env.R2_SECRET_ACCESS_KEY) missing.push('R2_SECRET_ACCESS_KEY');
    if (!env.R2_BUCKET_AUDIO) missing.push('R2_BUCKET_AUDIO');
    if (!env.R2_BUCKET_IMAGES) missing.push('R2_BUCKET_IMAGES');
    return missing;
  }

  isConfigured(): boolean {
    return this.getMissingConfigKeys().length === 0;
  }

  private resolveConfig(): Result<R2Config, AppError> {
    const missing = this.getMissingConfigKeys();
    if (missing.length > 0) {
      return err(
        appError(
          ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED,
          `Cloudflare R2 storage is not configured (missing: ${missing.join(', ')}).`,
          503,
        ),
      );
    }
    const env = getServerEnv();
    return ok({
      accountId: env.R2_ACCOUNT_ID!,
      accessKeyId: env.R2_ACCESS_KEY_ID!,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      audioBucket: env.R2_BUCKET_AUDIO!,
      imagesBucket: env.R2_BUCKET_IMAGES!,
    });
  }

  private getClient(cfg: R2Config): AwsClient {
    const cacheKey = `${cfg.accountId}:${cfg.accessKeyId}:${cfg.secretAccessKey}`;
    if (!this.cachedClient || this.cachedClientKey !== cacheKey) {
      this.cachedClient = new AwsClient({
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
        service: 's3',
        region: 'auto',
        retries: 2,
      });
      this.cachedClientKey = cacheKey;
    }
    return this.cachedClient;
  }

  private bucketForKind(cfg: R2Config, kind: StorageMediaKind): string {
    return kind === 'audio' ? cfg.audioBucket : cfg.imagesBucket;
  }

  private buildObjectUrl(cfg: R2Config, kind: StorageMediaKind, key: string): URL {
    const bucket = this.bucketForKind(cfg, kind);
    return new URL(`https://${cfg.accountId}.r2.cloudflarestorage.com/${bucket}/${encodeObjectKey(key)}`);
  }

  async createSignedUpload(input: {
    kind: StorageMediaKind;
    key: string;
    contentType: string;
    maxBytes: number;
    expiresInSeconds?: number;
  }): Promise<Result<SignedUploadInstruction, AppError>> {
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);

    const ttl = Math.min(Math.max(input.expiresInSeconds ?? DEFAULT_SIGNED_URL_TTL_SECONDS, 60), 900);
    const url = this.buildObjectUrl(cfg, input.kind, input.key);
    url.searchParams.set('X-Amz-Expires', String(ttl));

    try {
      const signed = await client.sign(url.toString(), {
        method: 'PUT',
        headers: {
          'Content-Type': input.contentType,
        },
        aws: {
          signQuery: true,
          allHeaders: true,
        },
      });
      return ok({
        strategy: 'http_put',
        provider: this.id,
        path: input.key,
        url: signed.url,
        headers: {
          'Content-Type': input.contentType,
        },
      });
    } catch {
      return err(
        appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to sign Cloudflare R2 upload URL.', 502),
      );
    }
  }

  async headObject(input: {
    kind: StorageMediaKind;
    key: string;
  }): Promise<Result<HeadObjectResult | null, AppError>> {
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);
    const url = this.buildObjectUrl(cfg, input.kind, input.key);

    try {
      const res = await client.fetch(url.toString(), {
        method: 'HEAD',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status === 404) return ok(null);
      if (!res.ok) {
        return err(
          appError(ERROR_CODES.STORAGE_UNAVAILABLE, `R2 HEAD failed with status ${res.status}.`, 502),
        );
      }
      const rawLength = res.headers.get('content-length');
      const parsedLen = rawLength ? Number.parseInt(rawLength, 10) : NaN;
      return ok({
        exists: true,
        contentLength: Number.isFinite(parsedLen) ? parsedLen : null,
        contentType: res.headers.get('content-type'),
      });
    } catch {
      return err(appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to reach Cloudflare R2 storage.', 502));
    }
  }

  async readRange(input: {
    kind: StorageMediaKind;
    key: string;
    start: number;
    end: number;
  }): Promise<Result<Uint8Array | null, AppError>> {
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);
    const url = this.buildObjectUrl(cfg, input.kind, input.key);

    try {
      const res = await client.fetch(url.toString(), {
        method: 'GET',
        headers: {
          Range: `bytes=${Math.max(0, input.start)}-${Math.max(0, input.end)}`,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status === 404) return ok(null);
      if (!res.ok && res.status !== 206) {
        return err(
          appError(ERROR_CODES.STORAGE_UNAVAILABLE, `R2 range read failed with status ${res.status}.`, 502),
        );
      }
      return ok(new Uint8Array(await res.arrayBuffer()));
    } catch {
      return err(appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to read range from Cloudflare R2.', 502));
    }
  }

  async download(input: {
    kind: StorageMediaKind;
    key: string;
  }): Promise<Result<Uint8Array | null, AppError>> {
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);
    const url = this.buildObjectUrl(cfg, input.kind, input.key);

    try {
      const res = await client.fetch(url.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status === 404) return ok(null);
      if (!res.ok) {
        return err(
          appError(ERROR_CODES.STORAGE_UNAVAILABLE, `R2 download failed with status ${res.status}.`, 502),
        );
      }
      return ok(new Uint8Array(await res.arrayBuffer()));
    } catch {
      return err(appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to download object from R2.', 502));
    }
  }

  async putObject(input: {
    kind: StorageMediaKind;
    key: string;
    body: Uint8Array;
    contentType: string;
    cacheControl?: string;
  }): Promise<Result<void, AppError>> {
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);
    const url = this.buildObjectUrl(cfg, input.kind, input.key);

    try {
      const payloadCopy = new Uint8Array(input.body.byteLength);
      payloadCopy.set(input.body);
      const res = await client.fetch(url.toString(), {
        method: 'PUT',
        headers: {
          'Content-Type': input.contentType,
          ...(input.cacheControl ? { 'Cache-Control': input.cacheControl } : {}),
        },
        body: payloadCopy,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!res.ok) {
        return err(
          appError(ERROR_CODES.STORAGE_UNAVAILABLE, `R2 upload failed with status ${res.status}.`, 502),
        );
      }
      return ok(undefined);
    } catch {
      return err(appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to upload object to R2.', 502));
    }
  }

  async createSignedReadUrl(input: {
    kind: StorageMediaKind;
    key: string;
    expiresInSeconds: number;
  }): Promise<Result<string | null, AppError>> {
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);

    const ttl = Math.min(Math.max(input.expiresInSeconds, 30), 900);
    const url = this.buildObjectUrl(cfg, input.kind, input.key);
    url.searchParams.set('X-Amz-Expires', String(ttl));

    try {
      const signed = await client.sign(url.toString(), {
        method: 'GET',
        aws: { signQuery: true },
      });
      return ok(signed.url);
    } catch {
      return err(
        appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to sign Cloudflare R2 read URL.', 502),
      );
    }
  }

  async removeObjects(input: {
    kind: StorageMediaKind;
    keys: string[];
  }): Promise<Result<void, AppError>> {
    if (input.keys.length === 0) return ok(undefined);
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);

    const uniqueKeys = [...new Set(input.keys.filter(Boolean))];
    let cursor = 0;

    const worker = async (): Promise<Result<void, AppError>> => {
      while (cursor < uniqueKeys.length) {
        const key = uniqueKeys[cursor];
        cursor += 1;
        if (!key) continue;
        const url = this.buildObjectUrl(cfg, input.kind, key);
        try {
          const res = await client.fetch(url.toString(), {
            method: 'DELETE',
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          if (!res.ok && res.status !== 204 && res.status !== 404) {
            return err(
              appError(
                ERROR_CODES.STORAGE_UNAVAILABLE,
                `R2 delete failed with status ${res.status}.`,
                502,
              ),
            );
          }
        } catch {
          return err(
            appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to delete object from R2.', 502),
          );
        }
      }
      return ok(undefined);
    };

    const workers = Array.from({ length: Math.min(DELETE_CONCURRENCY, uniqueKeys.length) }, () =>
      worker(),
    );
    const results = await Promise.all(workers);
    const failed = results.find((r) => !r.ok);
    return failed ?? ok(undefined);
  }

  async listObjects(input: {
    kind: StorageMediaKind;
    prefix?: string;
  }): Promise<Result<StoredObjectSummary[], AppError>> {
    const cfgRes = this.resolveConfig();
    if (!cfgRes.ok) return cfgRes;
    const cfg = cfgRes.value;
    const client = this.getClient(cfg);
    const bucket = this.bucketForKind(cfg, input.kind);

    const collected: StoredObjectSummary[] = [];
    let continuationToken: string | null = null;

    try {
      do {
        const url = new URL(`https://${cfg.accountId}.r2.cloudflarestorage.com/${bucket}`);
        url.searchParams.set('list-type', '2');
        url.searchParams.set('max-keys', '1000');
        if (input.prefix) url.searchParams.set('prefix', input.prefix);
        if (continuationToken) url.searchParams.set('continuation-token', continuationToken);

        const res = await client.fetch(url.toString(), {
          method: 'GET',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!res.ok) {
          return err(
            appError(
              ERROR_CODES.STORAGE_UNAVAILABLE,
              `R2 list failed with status ${res.status}.`,
              502,
            ),
          );
        }
        const xml = await res.text();
        const parsed = parseListObjectsV2Xml(xml);
        collected.push(...parsed.items);
        continuationToken = parsed.nextToken;
      } while (continuationToken);

      return ok(collected);
    } catch {
      return err(
        appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to list Cloudflare R2 bucket objects.', 502),
      );
    }
  }
}
