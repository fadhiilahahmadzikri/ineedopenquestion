import 'server-only';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { SttFailureKind } from '@/shared/config';
import { getDb, sttConnectors, tenantSttSettings } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, type Result } from '@/shared/lib/result';
import { decryptConnectorApiKey } from './groq-connectors.repo.server';

export interface ActiveGroqKeyCandidate {
  connectorId: string;
  connectorName: string;
  apiKey: string;
}

interface GroqErrorDetails {
  sttFailureKind?: SttFailureKind;
  retryAfterSec?: number;
}

function readGroqErrorDetails(error: AppError): GroqErrorDetails {
  if (!error.details || typeof error.details !== 'object') return {};
  const record = error.details as Record<string, unknown>;
  const kind = record.sttFailureKind;
  const retry = record.retryAfterSec;
  return {
    sttFailureKind: typeof kind === 'string' ? (kind as SttFailureKind) : undefined,
    retryAfterSec: typeof retry === 'number' && Number.isFinite(retry) ? retry : undefined,
  };
}

function isFailoverEligibleError(error: AppError): boolean {
  const kind = readGroqErrorDetails(error).sttFailureKind;
  return (
    kind === 'rate_limit' ||
    kind === 'quota_exhausted' ||
    kind === 'auth_invalid' ||
    error.code === ERROR_CODES.RATE_LIMITED ||
    error.code === ERROR_CODES.STT_UNCONFIGURED
  );
}

function selectExhaustedPoolError(
  rows: Array<typeof sttConnectors.$inferSelect>,
  now: Date,
): AppError {
  const cooling = rows
    .filter((r) => r.cooldownUntil && r.cooldownUntil.getTime() > now.getTime())
    .sort((a, b) => a.cooldownUntil!.getTime() - b.cooldownUntil!.getTime());

  const earliestCooldown = cooling[0];
  if (earliestCooldown?.cooldownUntil) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((earliestCooldown.cooldownUntil.getTime() - now.getTime()) / 1000),
    );
    return appError(
      ERROR_CODES.RATE_LIMITED,
      `Semua API key Groq sedang dalam jeda rate limit. Siap kembali dalam ${retryAfterSec} detik.`,
      429,
      {
        sttFailureKind: 'rate_limit' satisfies SttFailureKind,
        retryAfterSec,
        resumeAt: earliestCooldown.cooldownUntil.toISOString(),
        reason: 'pool_rate_limit',
      },
    );
  }

  const exhausted = rows
    .filter((r) => r.quotaExhaustedUntil && r.quotaExhaustedUntil.getTime() > now.getTime())
    .sort((a, b) => a.quotaExhaustedUntil!.getTime() - b.quotaExhaustedUntil!.getTime());

  if (exhausted[0]?.quotaExhaustedUntil) {
    return appError(
      ERROR_CODES.RATE_LIMITED,
      'Semua API key Groq aktif untuk organisasi ini telah kehabisan kuota. Tambahkan API key baru atau reset status di menu Konektor.',
      429,
      {
        sttFailureKind: 'quota_exhausted' satisfies SttFailureKind,
        resumeAt: exhausted[0].quotaExhaustedUntil.toISOString(),
        reason: 'pool_quota_exhausted',
      },
    );
  }

  return appError(
    ERROR_CODES.STT_UNCONFIGURED,
    'Semua API key Groq aktif tidak valid atau gagal didekripsi. Periksa kunci Anda di menu Konektor.',
    503,
    { sttFailureKind: 'auth_invalid' satisfies SttFailureKind, reason: 'pool_auth_invalid' },
  );
}

export async function hasTenantGroqConnectors(tenantId: string): Promise<boolean> {
  const db = getDb();
  const rows = await db
    .select({ id: sttConnectors.id })
    .from(sttConnectors)
    .where(eq(sttConnectors.tenantId, tenantId))
    .limit(1);
  return rows.length > 0;
}

export async function resolveTenantGroqCandidates(
  tenantId: string,
  now: Date = new Date(),
): Promise<Result<ActiveGroqKeyCandidate[], AppError>> {
  const db = getDb();
  const [enabledRows, settingsRows] = await Promise.all([
    db
      .select()
      .from(sttConnectors)
      .where(and(eq(sttConnectors.tenantId, tenantId), eq(sttConnectors.isEnabled, true)))
      .orderBy(asc(sttConnectors.priority), asc(sttConnectors.createdAt)),
    db
      .select()
      .from(tenantSttSettings)
      .where(eq(tenantSttSettings.tenantId, tenantId))
      .limit(1),
  ]);

  if (enabledRows.length === 0) {
    return err(
      appError(
        ERROR_CODES.STT_UNCONFIGURED,
        'Belum ada API key Groq yang aktif untuk organisasi ini. Tambahkan koneksi Groq di menu Konektor.',
        503,
        { sttFailureKind: 'auth_invalid' satisfies SttFailureKind, reason: 'api_key_missing' },
      ),
    );
  }

  const healthy: ActiveGroqKeyCandidate[] = [];
  for (const row of enabledRows) {
    const blockedByQuota = row.quotaExhaustedUntil && row.quotaExhaustedUntil.getTime() > now.getTime();
    const blockedByCooldown = row.cooldownUntil && row.cooldownUntil.getTime() > now.getTime();
    if (row.invalidKeyReason || blockedByQuota || blockedByCooldown) {
      continue;
    }
    const decrypted = decryptConnectorApiKey(row);
    if (!decrypted.ok) {
      serverLogger.warn('Failed to decrypt Groq connector key', {
        tenantId,
        connectorId: row.id,
        error: decrypted.error.message,
      });
      continue;
    }
    healthy.push({
      connectorId: row.id,
      connectorName: row.name,
      apiKey: decrypted.value,
    });
  }

  if (healthy.length === 0) {
    return err(selectExhaustedPoolError(enabledRows, now));
  }

  const useRoundRobin = Boolean(settingsRows[0]?.roundRobinEnabled) && enabledRows.length >= 2;
  if (!useRoundRobin || healthy.length < 2) {
    return { ok: true, value: healthy };
  }

  const [cursorRow] = await db
    .insert(tenantSttSettings)
    .values({
      tenantId,
      roundRobinEnabled: true,
      rrCursor: 1,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: tenantSttSettings.tenantId,
      set: {
        rrCursor: sql`${tenantSttSettings.rrCursor} + 1`,
        updatedAt: now,
      },
    })
    .returning({ rrCursor: tenantSttSettings.rrCursor });

  const startIdx = Math.max(0, (cursorRow?.rrCursor ?? 1) - 1) % healthy.length;
  return {
    ok: true,
    value: [...healthy.slice(startIdx), ...healthy.slice(0, startIdx)],
  };
}

function summarizeFailoverErrors(errors: AppError[]): AppError {
  const rateLimited = errors.filter(
    (e) =>
      readGroqErrorDetails(e).sttFailureKind === 'rate_limit' ||
      e.code === ERROR_CODES.RATE_LIMITED,
  );
  if (rateLimited.length > 0 && rateLimited.length === errors.length) {
    return rateLimited.sort(
      (a, b) =>
        (readGroqErrorDetails(a).retryAfterSec ?? Number.MAX_SAFE_INTEGER) -
        (readGroqErrorDetails(b).retryAfterSec ?? Number.MAX_SAFE_INTEGER),
    )[0]!;
  }

  const quotaError = errors.find((e) => readGroqErrorDetails(e).sttFailureKind === 'quota_exhausted');
  if (quotaError) return quotaError;

  const rateLimitError = rateLimited[0];
  if (rateLimitError) return rateLimitError;

  return errors[errors.length - 1]!;
}

export async function executeWithTenantGroqPool<T>(
  tenantId: string,
  executor: (candidate: ActiveGroqKeyCandidate) => Promise<Result<T, AppError>>,
): Promise<Result<T, AppError>> {
  const candidatesRes = await resolveTenantGroqCandidates(tenantId);
  if (!candidatesRes.ok) return candidatesRes;

  const collectedErrors: AppError[] = [];
  for (const candidate of candidatesRes.value) {
    const result = await executor(candidate);
    if (result.ok) {
      return result;
    }

    if (!isFailoverEligibleError(result.error)) {
      return result;
    }

    collectedErrors.push(result.error);
    serverLogger.warn('Groq connector failed over to next key', {
      tenantId,
      connectorId: candidate.connectorId,
      code: result.error.code,
      kind: readGroqErrorDetails(result.error).sttFailureKind,
    });
  }

  return err(summarizeFailoverErrors(collectedErrors));
}
