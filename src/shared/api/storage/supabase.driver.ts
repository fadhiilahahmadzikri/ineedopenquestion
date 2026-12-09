import 'server-only';
import { AUDIO_BUCKET_NAME, SELFIE_BUCKET_NAME } from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';
import type { SignedUploadInstruction, StorageMediaKind } from './contracts';
import type { HeadObjectResult, StorageDriver, StoredObjectSummary } from './ports';

const REQUEST_TIMEOUT_MS = 20_000;

function isNotFoundMessage(message: string | undefined, statusCode?: string | number): boolean {
  if (statusCode === 404 || statusCode === '404') return true;
  const msg = message?.toLowerCase() ?? '';
  return msg.includes('not found') || msg.includes('nosuchkey') || msg.includes('404');
}

export class SupabaseStorageDriver implements StorageDriver {
  readonly id = 'supabase' as const;

  getMissingConfigKeys(): string[] {
    try {
      const env = getServerEnv();
      const missing: string[] = [];
      if (!env.NEXT_PUBLIC_SUPABASE_URL) missing.push('NEXT_PUBLIC_SUPABASE_URL');
      if (!env.SUPABASE_SECRET_KEY) missing.push('SUPABASE_SECRET_KEY');
      return missing;
    } catch {
      return ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SECRET_KEY'];
    }
  }

  isConfigured(): boolean {
    return this.getMissingConfigKeys().length === 0;
  }

  private bucketForKind(kind: StorageMediaKind): string {
    return kind === 'audio' ? AUDIO_BUCKET_NAME : SELFIE_BUCKET_NAME;
  }

  async createSignedUpload(input: {
    kind: StorageMediaKind;
    key: string;
    contentType: string;
    maxBytes: number;
  }): Promise<Result<SignedUploadInstruction, AppError>> {
    const bucket = this.bucketForKind(input.kind);
    const supabase = getSupabaseSecretClient();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUploadUrl(input.key, { upsert: true });

    if (error || !data) {
      return err(
        appError(
          ERROR_CODES.STORAGE_UNAVAILABLE,
          error?.message ?? 'Failed to issue Supabase signed upload URL.',
          502,
        ),
      );
    }

    return ok({
      strategy: 'supabase_signed',
      provider: this.id,
      bucket,
      path: data.path,
      token: data.token,
    });
  }

  async headObject(input: {
    kind: StorageMediaKind;
    key: string;
  }): Promise<Result<HeadObjectResult | null, AppError>> {
    const bucket = this.bucketForKind(input.kind);
    const supabase = getSupabaseSecretClient();
    const { data, error } = await supabase.storage.from(bucket).info(input.key);

    if (error) {
      const errWithStatus = error as { status?: number; statusCode?: string | number; message?: string };
      if (isNotFoundMessage(errWithStatus.message, errWithStatus.status ?? errWithStatus.statusCode)) {
        return ok(null);
      }
      return err(
        appError(
          ERROR_CODES.STORAGE_UNAVAILABLE,
          error.message || 'Failed to inspect object metadata in Supabase Storage.',
          502,
        ),
      );
    }

    if (!data) return ok(null);
    return ok({
      exists: true,
      contentLength: typeof data.size === 'number' ? data.size : null,
      contentType: data.contentType ?? null,
    });
  }

  async readRange(input: {
    kind: StorageMediaKind;
    key: string;
    start: number;
    end: number;
  }): Promise<Result<Uint8Array | null, AppError>> {
    const signedRes = await this.createSignedReadUrl({
      kind: input.kind,
      key: input.key,
      expiresInSeconds: 60,
    });
    if (!signedRes.ok) return signedRes;
    if (!signedRes.value) return ok(null);

    try {
      const res = await fetch(signedRes.value, {
        headers: {
          Range: `bytes=${Math.max(0, input.start)}-${Math.max(0, input.end)}`,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status === 404) return ok(null);
      if (!res.ok && res.status !== 206) {
        return err(
          appError(
            ERROR_CODES.STORAGE_UNAVAILABLE,
            `Supabase range read failed with status ${res.status}.`,
            502,
          ),
        );
      }
      return ok(new Uint8Array(await res.arrayBuffer()));
    } catch {
      return err(
        appError(ERROR_CODES.STORAGE_UNAVAILABLE, 'Failed to read range from Supabase Storage.', 502),
      );
    }
  }

  async download(input: {
    kind: StorageMediaKind;
    key: string;
  }): Promise<Result<Uint8Array | null, AppError>> {
    const bucket = this.bucketForKind(input.kind);
    const supabase = getSupabaseSecretClient();
    const { data, error } = await supabase.storage.from(bucket).download(input.key);

    if (error || !data) {
      if (isNotFoundMessage(error?.message)) {
        return ok(null);
      }
      return err(
        appError(
          ERROR_CODES.STORAGE_UNAVAILABLE,
          error?.message ?? 'Failed to download object from Supabase Storage.',
          502,
        ),
      );
    }

    return ok(new Uint8Array(await data.arrayBuffer()));
  }

  async putObject(input: {
    kind: StorageMediaKind;
    key: string;
    body: Uint8Array;
    contentType: string;
    cacheControl?: string;
  }): Promise<Result<void, AppError>> {
    const bucket = this.bucketForKind(input.kind);
    const supabase = getSupabaseSecretClient();
    const payloadCopy = new Uint8Array(input.body.byteLength);
    payloadCopy.set(input.body);
    const blob = new Blob([payloadCopy], { type: input.contentType });

    const { error } = await supabase.storage.from(bucket).upload(input.key, blob, {
      contentType: input.contentType,
      upsert: true,
      ...(input.cacheControl ? { cacheControl: input.cacheControl } : {}),
    });

    if (error) {
      return err(
        appError(ERROR_CODES.STORAGE_UNAVAILABLE, `Supabase upload failed: ${error.message}`, 502),
      );
    }
    return ok(undefined);
  }

  async createSignedReadUrl(input: {
    kind: StorageMediaKind;
    key: string;
    expiresInSeconds: number;
  }): Promise<Result<string | null, AppError>> {
    const bucket = this.bucketForKind(input.kind);
    const supabase = getSupabaseSecretClient();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(input.key, input.expiresInSeconds);

    if (error) {
      if (isNotFoundMessage(error.message)) return ok(null);
      return err(
        appError(
          ERROR_CODES.STORAGE_UNAVAILABLE,
          error.message || 'Failed to create Supabase signed read URL.',
          502,
        ),
      );
    }
    return ok(data?.signedUrl ?? null);
  }

  async removeObjects(input: {
    kind: StorageMediaKind;
    keys: string[];
  }): Promise<Result<void, AppError>> {
    const uniqueKeys = [...new Set(input.keys.filter(Boolean))];
    if (uniqueKeys.length === 0) return ok(undefined);

    const bucket = this.bucketForKind(input.kind);
    const supabase = getSupabaseSecretClient();
    const batchSize = 100;
    for (let i = 0; i < uniqueKeys.length; i += batchSize) {
      const slice = uniqueKeys.slice(i, i + batchSize);
      const { error } = await supabase.storage.from(bucket).remove(slice);
      if (error) {
        return err(
          appError(ERROR_CODES.STORAGE_UNAVAILABLE, `Supabase removal failed: ${error.message}`, 502),
        );
      }
    }
    return ok(undefined);
  }

  async listObjects(input: {
    kind: StorageMediaKind;
    prefix?: string;
  }): Promise<Result<StoredObjectSummary[], AppError>> {
    const bucket = this.bucketForKind(input.kind);
    const supabase = getSupabaseSecretClient();
    const results: StoredObjectSummary[] = [];

    const walk = async (dir: string): Promise<Result<void, AppError>> => {
      let offset = 0;
      const limit = 200;
      while (true) {
        const { data, error } = await supabase.storage.from(bucket).list(dir, { limit, offset });
        if (error) {
          return err(
            appError(ERROR_CODES.STORAGE_UNAVAILABLE, `Supabase list failed: ${error.message}`, 502),
          );
        }
        const entries = data ?? [];
        for (const entry of entries) {
          if (!entry.name) continue;
          const fullPath = dir ? `${dir}/${entry.name}` : entry.name;
          if (!entry.id) {
            const sub = await walk(fullPath);
            if (!sub.ok) return sub;
          } else {
            const metadata = entry.metadata as { size?: number } | null | undefined;
            const sizeBytes = typeof metadata?.size === 'number' ? metadata.size : 0;
            const createdMs = entry.created_at ? Date.parse(entry.created_at) : Date.now();
            results.push({
              key: fullPath,
              sizeBytes,
              lastModifiedMs: Number.isFinite(createdMs) ? createdMs : Date.now(),
            });
          }
        }
        if (entries.length < limit) break;
        offset += entries.length;
      }
      return ok(undefined);
    };

    const startDir = input.prefix ? input.prefix.replace(/\/+$/, '') : '';
    const walked = await walk(startDir);
    if (!walked.ok) return walked;
    return ok(results);
  }
}
