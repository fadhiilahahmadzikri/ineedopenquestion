import { createClient } from '@supabase/supabase-js';
import { AwsClient } from 'aws4fetch';
import postgres from 'postgres';

const AUDIO_BUCKET = 'interview-audio';
const SELFIE_BUCKET = 'interview-selfies';

interface CliOptions {
  dryRun: boolean;
  cleanupSource: boolean;
  limit: number | null;
}

function parseCliArgs(argv: string[]): CliOptions {
  let dryRun = false;
  let cleanupSource = false;
  let limit: number | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--cleanup-source') {
      cleanupSource = true;
    } else if (arg === '--limit') {
      const raw = argv[i + 1];
      i += 1;
      const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
      if (!Number.isFinite(parsed) || parsed < 1) {
        throw new Error('--limit requires a positive integer.');
      }
      limit = parsed;
    }
  }

  return { dryRun, cleanupSource, limit };
}

function requireEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

function encodeObjectKey(key: string): string {
  return key
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function headR2Object(
  client: AwsClient,
  accountId: string,
  bucket: string,
  key: string,
): Promise<{ exists: boolean; sizeBytes: number | null }> {
  const url = `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${encodeObjectKey(key)}`;
  const res = await client.fetch(url, { method: 'HEAD' });
  if (res.status === 404) {
    return { exists: false, sizeBytes: null };
  }
  if (!res.ok) {
    throw new Error(`R2 HEAD failed (${res.status}) for ${bucket}/${key}`);
  }
  const lenRaw = res.headers.get('content-length');
  const parsedLen = lenRaw ? Number.parseInt(lenRaw, 10) : Number.NaN;
  return {
    exists: true,
    sizeBytes: Number.isFinite(parsedLen) ? parsedLen : null,
  };
}

async function putR2Object(
  client: AwsClient,
  accountId: string,
  bucket: string,
  key: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<void> {
  const url = `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${encodeObjectKey(key)}`;
  const res = await client.fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
    },
    body: Buffer.from(bytes),
  });
  if (!res.ok) {
    throw new Error(`R2 PUT failed (${res.status}) for ${bucket}/${key}`);
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const dbUrl = process.env.DATABASE_DIRECT_URL?.trim() || requireEnv('DATABASE_URL');
  const supabaseUrl = requireEnv('NEXT_PUBLIC_SUPABASE_URL');
  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseKey) {
    throw new Error('Missing SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY.');
  }

  const r2AccountId = requireEnv('R2_ACCOUNT_ID');
  const r2AccessKeyId = requireEnv('R2_ACCESS_KEY_ID');
  const r2SecretAccessKey = requireEnv('R2_SECRET_ACCESS_KEY');
  const r2AudioBucket = requireEnv('R2_BUCKET_AUDIO');
  const r2ImagesBucket = requireEnv('R2_BUCKET_IMAGES');

  const sql = postgres(dbUrl, { prepare: false, max: 1 });
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const r2Client = new AwsClient({
    accessKeyId: r2AccessKeyId,
    secretAccessKey: r2SecretAccessKey,
    service: 's3',
    region: 'auto',
    retries: 2,
  });

  const stats = {
    audioTotal: 0,
    audioMigrated: 0,
    audioFailed: 0,
    selfieTotal: 0,
    selfieMigrated: 0,
    selfieFailed: 0,
    cleanedUpSource: 0,
  };

  try {
    const limitClause = opts.limit ? sql`limit ${opts.limit}` : sql``;

    const audioRows = await sql<
      Array<{
        id: string;
        audio_path: string;
        audio_mime: string | null;
        audio_size_bytes: number | null;
      }>
    >`
      select id, audio_path, audio_mime, audio_size_bytes
      from public.answers
      where audio_path is not null
        and audio_storage_provider = 'supabase'
      order by created_at asc
      ${limitClause}
    `;
    stats.audioTotal = audioRows.length;

    const selfieRows = await sql<
      Array<{
        id: string;
        selfie_path: string;
        selfie_mime: string | null;
        selfie_size_bytes: number | null;
      }>
    >`
      select id, selfie_path, selfie_mime, selfie_size_bytes
      from public.interview_sessions
      where selfie_path is not null
        and selfie_storage_provider = 'supabase'
      order by started_at asc
      ${limitClause}
    `;
    stats.selfieTotal = selfieRows.length;

    console.info(
      JSON.stringify({
        mode: opts.dryRun ? 'dry-run' : 'live',
        cleanupSource: opts.cleanupSource,
        audioCandidates: stats.audioTotal,
        selfieCandidates: stats.selfieTotal,
        targetAudioBucket: r2AudioBucket,
        targetImagesBucket: r2ImagesBucket,
      }),
    );

    if (opts.dryRun) {
      return;
    }

    for (const row of audioRows) {
      try {
        const existingHead = await headR2Object(
          r2Client,
          r2AccountId,
          r2AudioBucket,
          row.audio_path,
        );

        let expectedBytes = row.audio_size_bytes;
        if (!existingHead.exists || (expectedBytes && existingHead.sizeBytes !== expectedBytes)) {
          const { data: blob, error } = await supabase.storage
            .from(AUDIO_BUCKET)
            .download(row.audio_path);
          if (error || !blob) {
            throw new Error(`Supabase download failed: ${error?.message ?? 'empty object'}`);
          }
          const bytes = new Uint8Array(await blob.arrayBuffer());
          expectedBytes = bytes.byteLength;
          await putR2Object(
            r2Client,
            r2AccountId,
            r2AudioBucket,
            row.audio_path,
            bytes,
            row.audio_mime || blob.type || 'audio/webm',
          );
          const verifyHead = await headR2Object(
            r2Client,
            r2AccountId,
            r2AudioBucket,
            row.audio_path,
          );
          if (!verifyHead.exists || verifyHead.sizeBytes !== expectedBytes) {
            throw new Error(
              `Verification mismatch after R2 PUT (expected=${expectedBytes}, got=${verifyHead.sizeBytes})`,
            );
          }
        }

        await sql`
          update public.answers
          set audio_storage_provider = 'r2'
          where id = ${row.id}
            and audio_path = ${row.audio_path}
            and audio_storage_provider = 'supabase'
        `;
        stats.audioMigrated += 1;

        if (opts.cleanupSource) {
          const { error: rmErr } = await supabase.storage
            .from(AUDIO_BUCKET)
            .remove([row.audio_path]);
          if (rmErr) {
            console.warn(`Cleanup skipped for audio ${row.audio_path}: ${rmErr.message}`);
          } else {
            stats.cleanedUpSource += 1;
          }
        }
      } catch (err) {
        stats.audioFailed += 1;
        console.error(
          `Audio migration failed for ${row.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    for (const row of selfieRows) {
      try {
        const existingHead = await headR2Object(
          r2Client,
          r2AccountId,
          r2ImagesBucket,
          row.selfie_path,
        );

        let expectedBytes = row.selfie_size_bytes;
        if (!existingHead.exists || (expectedBytes && existingHead.sizeBytes !== expectedBytes)) {
          const { data: blob, error } = await supabase.storage
            .from(SELFIE_BUCKET)
            .download(row.selfie_path);
          if (error || !blob) {
            throw new Error(`Supabase selfie download failed: ${error?.message ?? 'empty object'}`);
          }
          const bytes = new Uint8Array(await blob.arrayBuffer());
          expectedBytes = bytes.byteLength;
          await putR2Object(
            r2Client,
            r2AccountId,
            r2ImagesBucket,
            row.selfie_path,
            bytes,
            row.selfie_mime || blob.type || 'image/webp',
          );
          const verifyHead = await headR2Object(
            r2Client,
            r2AccountId,
            r2ImagesBucket,
            row.selfie_path,
          );
          if (!verifyHead.exists || verifyHead.sizeBytes !== expectedBytes) {
            throw new Error(
              `Verification mismatch after R2 selfie PUT (expected=${expectedBytes}, got=${verifyHead.sizeBytes})`,
            );
          }
        }

        await sql`
          update public.interview_sessions
          set selfie_storage_provider = 'r2'
          where id = ${row.id}
            and selfie_path = ${row.selfie_path}
            and selfie_storage_provider = 'supabase'
        `;
        stats.selfieMigrated += 1;

        if (opts.cleanupSource) {
          const { error: rmErr } = await supabase.storage
            .from(SELFIE_BUCKET)
            .remove([row.selfie_path]);
          if (rmErr) {
            console.warn(`Cleanup skipped for selfie ${row.selfie_path}: ${rmErr.message}`);
          } else {
            stats.cleanedUpSource += 1;
          }
        }
      } catch (err) {
        stats.selfieFailed += 1;
        console.error(
          `Selfie migration failed for ${row.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    console.info(JSON.stringify({ completed: true, stats }));
    if (stats.audioFailed > 0 || stats.selfieFailed > 0) {
      process.exitCode = 1;
    }
  } finally {
    await sql.end();
  }
}

void main();
