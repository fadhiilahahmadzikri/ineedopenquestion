import 'server-only';
import { desc, eq, gte, sql } from 'drizzle-orm';
import { GROQ_PIPELINE_CONFIG } from '@/shared/config';
import { getDb, groqBudgetState, groqTranscriptionCache, groqUsageLedger } from '@/shared/lib/db';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type {
  CanonicalTranscriptIr,
  GroqBudgetOverview,
  GroqLimitsSnapshot,
  Manifest,
  RawGroqChunkRecord,
} from './groq-types';

export interface CachedGroqRecord {
  cacheKey: string;
  audioSha256: string;
  model: string;
  language: string;
  durationMs: number;
  manifest: Manifest;
  rawChunks: RawGroqChunkRecord[];
  ir: CanonicalTranscriptIr;
  hitCount: number;
}

function applyHeadroom(limit: number, headroomPct: number): number {
  return Math.max(1, Math.floor(limit * (1 - headroomPct / 100)));
}

export function loadGroqLimitsFromEnv(): GroqLimitsSnapshot {
  const env = getServerEnv();
  const h = env.GROQ_HEADROOM_PCT;
  return {
    model: env.GROQ_STT_MODEL,
    headroomPct: h,
    rpmLimit: env.GROQ_RPM_LIMIT,
    rpmEffective: applyHeadroom(env.GROQ_RPM_LIMIT, h),
    rpdLimit: env.GROQ_RPD_LIMIT,
    rpdEffective: applyHeadroom(env.GROQ_RPD_LIMIT, h),
    ashLimit: env.GROQ_ASH_LIMIT,
    ashEffective: applyHeadroom(env.GROQ_ASH_LIMIT, h),
    asdLimit: env.GROQ_ASD_LIMIT,
    asdEffective: applyHeadroom(env.GROQ_ASD_LIMIT, h),
  };
}

function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
}

export function buildGroqUsageWindowSelect(now: Date) {
  const oneMinAgoIso = new Date(now.getTime() - 60_000).toISOString();
  const oneHourAgoIso = new Date(now.getTime() - 3_600_000).toISOString();
  const utcDayStart = startOfUtcDay(now);
  const utcDayStartIso = utcDayStart.toISOString();
  const earliest = new Date(Math.min(now.getTime() - 3_600_000, utcDayStart.getTime()));

  return {
    utcDayStart,
    earliest,
    selection: {
      rpm: sql<number>`count(*) filter (where ${groqUsageLedger.createdAt} >= ${oneMinAgoIso}::timestamptz)::int`,
      ashSeconds: sql<number>`coalesce(sum(${groqUsageLedger.billedSeconds}) filter (where ${groqUsageLedger.createdAt} >= ${oneHourAgoIso}::timestamptz), 0)::int`,
      rpd: sql<number>`count(*) filter (where ${groqUsageLedger.createdAt} >= ${utcDayStartIso}::timestamptz)::int`,
      asdSeconds: sql<number>`coalesce(sum(${groqUsageLedger.billedSeconds}) filter (where ${groqUsageLedger.createdAt} >= ${utcDayStartIso}::timestamptz), 0)::int`,
    },
  };
}

async function queryWindowedGroqUsage(now: Date) {
  const db = getDb();
  const { utcDayStart, earliest, selection } = buildGroqUsageWindowSelect(now);

  const [stateRows, usageRows] = await Promise.all([
    db.select().from(groqBudgetState).where(eq(groqBudgetState.id, 1)).limit(1),
    db.select(selection).from(groqUsageLedger).where(gte(groqUsageLedger.createdAt, earliest)),
  ]);

  return {
    budgetState: stateRows[0] ?? null,
    usage: usageRows[0] ?? { rpm: 0, ashSeconds: 0, rpd: 0, asdSeconds: 0 },
    utcDayStart,
  };
}

export async function checkGroqAdmission(
  estimatedBilledSec: number,
  now: Date = new Date(),
): Promise<Result<{ limits: GroqLimitsSnapshot }, AppError>> {
  const limits = loadGroqLimitsFromEnv();
  const { budgetState, usage: u, utcDayStart } = await queryWindowedGroqUsage(now);

  if (budgetState?.pausedUntil && budgetState.pausedUntil.getTime() > now.getTime()) {
    const resumeAt = budgetState.pausedUntil.toISOString();
    const retryAfterSec = Math.max(1, Math.ceil((budgetState.pausedUntil.getTime() - now.getTime()) / 1000));
    return err(
      appError(
        ERROR_CODES.RATE_LIMITED,
        `Kuota Groq API sedang jeda sementara hingga ${new Date(resumeAt).toLocaleTimeString('id-ID')}.`,
        429,
        {
          sttFailureKind: 'rate_limit',
          retryAfterSec,
          resumeAt,
          reason: budgetState.lastReason ?? 'rate_limit_pause',
        },
      ),
    );
  }

  const billed = Math.max(GROQ_PIPELINE_CONFIG.MIN_BILLED_SECONDS, Math.ceil(estimatedBilledSec));

  if (u.rpm + 1 > limits.rpmEffective) {
    const resumeAt = new Date(now.getTime() + 60_000).toISOString();
    return err(
      appError(ERROR_CODES.RATE_LIMITED, 'Batas RPM aman Groq Whisper tercapai.', 429, {
        sttFailureKind: 'rate_limit',
        retryAfterSec: 60,
        resumeAt,
        reason: 'rpm_limit',
      }),
    );
  }

  if (u.ashSeconds + billed > limits.ashEffective) {
    const resumeAt = new Date(now.getTime() + 15 * 60_000).toISOString();
    return err(
      appError(
        ERROR_CODES.RATE_LIMITED,
        'Batas detik audio per jam (ASH) Groq Whisper tercapai.',
        429,
        {
          sttFailureKind: 'rate_limit',
          retryAfterSec: 15 * 60,
          resumeAt,
          reason: 'ash_limit',
        },
      ),
    );
  }

  if (u.rpd + 1 > limits.rpdEffective || u.asdSeconds + billed > limits.asdEffective) {
    const nextUtcMidnight = new Date(utcDayStart.getTime() + 86_400_000).toISOString();
    return err(
      appError(
        ERROR_CODES.RATE_LIMITED,
        'Kuota harian Groq Whisper (RPD/ASD) telah mencapai batas aman.',
        429,
        {
          sttFailureKind: 'quota_exhausted',
          resumeAt: nextUtcMidnight,
          reason: 'daily_limit',
        },
      ),
    );
  }

  return ok({ limits });
}

export async function recordGroqAttempt(input: {
  chunkIndex: number;
  model: string;
  statusCode: number;
  audioDurationMs: number;
  latencyMs: number;
  retryAfterSec?: number | null;
  errorCode?: string | null;
}): Promise<void> {
  const db = getDb();
  const billedSeconds = Math.max(
    GROQ_PIPELINE_CONFIG.MIN_BILLED_SECONDS,
    Math.ceil(Math.max(0, input.audioDurationMs) / 1000),
  );

  await db.insert(groqUsageLedger).values({
    chunkIndex: input.chunkIndex,
    model: input.model,
    statusCode: input.statusCode,
    audioDurationMs: Math.max(0, Math.round(input.audioDurationMs)),
    billedSeconds,
    latencyMs: Math.max(0, Math.round(input.latencyMs)),
    retryAfterSec: input.retryAfterSec ?? null,
    errorCode: input.errorCode ?? null,
  });

  if (input.statusCode === 429) {
    const waitSec = Math.max(15, Math.min(3600, input.retryAfterSec ?? 60));
    const pausedUntil = new Date(Date.now() + waitSec * 1000);
    await db
      .insert(groqBudgetState)
      .values({
        id: 1,
        pausedUntil,
        last429At: new Date(),
        lastReason: input.errorCode ?? 'http_429',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: groqBudgetState.id,
        set: {
          pausedUntil,
          last429At: new Date(),
          lastReason: input.errorCode ?? 'http_429',
          updatedAt: new Date(),
        },
      });
  }
}

export async function getCachedGroqTranscription(cacheKey: string): Promise<CachedGroqRecord | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(groqTranscriptionCache)
    .where(eq(groqTranscriptionCache.cacheKey, cacheKey))
    .limit(1);

  if (!row) return null;

  await db
    .update(groqTranscriptionCache)
    .set({
      hitCount: sql`${groqTranscriptionCache.hitCount} + 1`,
      lastAccessedAt: new Date(),
    })
    .where(eq(groqTranscriptionCache.cacheKey, cacheKey))
    .catch(() => {});

  return {
    cacheKey: row.cacheKey,
    audioSha256: row.audioSha256,
    model: row.model,
    language: row.language,
    durationMs: row.durationMs,
    manifest: row.manifestJson as unknown as Manifest,
    rawChunks: row.rawChunksJson as unknown as RawGroqChunkRecord[],
    ir: row.irJson as unknown as CanonicalTranscriptIr,
    hitCount: row.hitCount + 1,
  };
}

export async function saveCachedGroqTranscription(input: {
  cacheKey: string;
  audioSha256: string;
  model: string;
  language: string;
  paramsHash: string;
  durationMs: number;
  manifest: Manifest;
  rawChunks: RawGroqChunkRecord[];
  ir: CanonicalTranscriptIr;
  promptHint?: string;
}): Promise<void> {
  const db = getDb();
  await db
    .insert(groqTranscriptionCache)
    .values({
      cacheKey: input.cacheKey,
      audioSha256: input.audioSha256,
      model: input.model,
      language: input.language,
      paramsHash: input.paramsHash,
      durationMs: input.durationMs,
      manifestJson: input.manifest as unknown as Record<string, unknown>,
      rawChunksJson: input.rawChunks as unknown as unknown[],
      irJson: input.ir as unknown as Record<string, unknown>,
      promptHint: input.promptHint?.trim() || null,
    })
    .onConflictDoUpdate({
      target: groqTranscriptionCache.cacheKey,
      set: {
        lastAccessedAt: new Date(),
      },
    });
}

export async function getGroqBudgetOverview(): Promise<GroqBudgetOverview> {
  const env = getServerEnv();
  const limits = loadGroqLimitsFromEnv();
  const db = getDb();
  const now = new Date();

  const [{ budgetState: st, usage: u }, cacheAggRows, recentRows] = await Promise.all([
    queryWindowedGroqUsage(now),
    db
      .select({
        entriesCount: sql<number>`count(*)::int`,
        totalHits: sql<number>`coalesce(sum(${groqTranscriptionCache.hitCount}), 0)::int`,
        savedBilledSeconds: sql<number>`coalesce(sum(${groqTranscriptionCache.hitCount} * greatest(${GROQ_PIPELINE_CONFIG.MIN_BILLED_SECONDS}, ceil(${groqTranscriptionCache.durationMs} / 1000.0))), 0)::int`,
      })
      .from(groqTranscriptionCache),
    db.select().from(groqUsageLedger).orderBy(desc(groqUsageLedger.createdAt)).limit(12),
  ]);

  const c = cacheAggRows[0] ?? { entriesCount: 0, totalHits: 0, savedBilledSeconds: 0 };

  return {
    configured: Boolean(env.GROQ_API_KEY?.trim()),
    limits,
    used: u,
    remaining: {
      rpm: Math.max(0, limits.rpmEffective - u.rpm),
      rpd: Math.max(0, limits.rpdEffective - u.rpd),
      ashSeconds: Math.max(0, limits.ashEffective - u.ashSeconds),
      asdSeconds: Math.max(0, limits.asdEffective - u.asdSeconds),
    },
    pausedUntil:
      st?.pausedUntil && st.pausedUntil.getTime() > now.getTime()
        ? st.pausedUntil.toISOString()
        : null,
    last429At: st?.last429At ? st.last429At.toISOString() : null,
    lastReason: st?.lastReason ?? null,
    cacheStats: c,
    recentAttempts: recentRows.map((r) => ({
      id: r.id,
      model: r.model,
      statusCode: r.statusCode,
      billedSeconds: r.billedSeconds,
      latencyMs: r.latencyMs,
      errorCode: r.errorCode,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
