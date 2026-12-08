import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { getAudioStorageStats, getSupabaseDatabaseQuotaStats } from '@/entities/answer/server';
import { listLiveProtectedSessionIdsBestEffort } from '@/entities/session/server';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { dbBackupRuns, executeKeepalivePing, getDb, keepalive } from '@/shared/lib/db';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import { getGroqBudgetOverview } from '@/shared/lib/stt/index.server';
import type { DbBackupRunRecord, KeepaliveStatus, SystemMonitorOverview } from '../model/types';
import { backupReportPayloadSchema } from './contracts';

const REPLAY_WINDOW_SECONDS = 300;

function computeKeepaliveStatus(lastPingAt: Date, pingCount: number): KeepaliveStatus {
  const ageHours = Math.max(0, (Date.now() - lastPingAt.getTime()) / (1000 * 60 * 60));
  return {
    lastPingAt: lastPingAt.toISOString(),
    pingCount,
    ageHours: Math.round(ageHours * 10) / 10,
    stale: ageHours > ARCHIVE_LIMITS.KEEPALIVE_STALE_HOURS,
  };
}

function mapBackupRunRow(row: typeof dbBackupRuns.$inferSelect): DbBackupRunRecord {
  const ageHours = Math.max(0, (Date.now() - row.finishedAt.getTime()) / (1000 * 60 * 60));
  return {
    id: row.id,
    runId: row.runId,
    status: row.status === 'failed' ? 'failed' : 'success',
    stage: row.stage,
    errorMessage: row.errorMessage,
    warnings: row.warnings,
    fileName: row.fileName,
    sha256: row.sha256,
    dbSizeBytes: row.dbSizeBytes,
    dumpBytes: row.dumpBytes,
    encryptedBytes: row.encryptedBytes,
    driveBackupBytes: row.driveBackupBytes,
    driveFreeBytes: row.driveFreeBytes,
    drillPassed: row.drillPassed,
    runUrl: row.runUrl,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt.toISOString(),
    durationSeconds: row.durationSeconds,
    stale: ageHours > ARCHIVE_LIMITS.KEEPALIVE_STALE_HOURS,
  };
}

export async function getSystemMonitorOverviewUseCase(): Promise<SystemMonitorOverview> {
  const db = getDb();
  const protectedIdsPromise = listLiveProtectedSessionIdsBestEffort();

  const [storage, database, keepaliveRows, runRows, groqBudget] = await Promise.all([
    protectedIdsPromise.then((ids) => getAudioStorageStats(undefined, ids)),
    protectedIdsPromise.then((ids) => getSupabaseDatabaseQuotaStats(ids)),
    db.select().from(keepalive).where(eq(keepalive.id, 1)).limit(1),
    db.select().from(dbBackupRuns).orderBy(desc(dbBackupRuns.finishedAt)).limit(30),
    getGroqBudgetOverview(),
  ]);

  const kaRow = keepaliveRows[0];
  return {
    storage,
    database,
    keepalive: kaRow ? computeKeepaliveStatus(kaRow.lastPingAt, kaRow.pingCount) : null,
    backupRuns: runRows.map(mapBackupRunRow),
    groqBudget,
  };
}

export async function pingKeepaliveNowUseCase(): Promise<Result<KeepaliveStatus, AppError>> {
  await executeKeepalivePing();
  const db = getDb();
  const rows = await db.select().from(keepalive).where(eq(keepalive.id, 1)).limit(1);
  const kaRow = rows[0];
  if (!kaRow) {
    return err(
      appError(ERROR_CODES.INTERNAL_ERROR, 'Baris keepalive (id=1) tidak ditemukan.', 500),
    );
  }
  return ok(computeKeepaliveStatus(kaRow.lastPingAt, kaRow.pingCount));
}

export async function triggerDbBackupUseCase(input?: {
  drill?: boolean;
}): Promise<Result<{ triggeredAt: string; workflow: string; repo: string; drill: boolean }, AppError>> {
  const env = getServerEnv();
  const token = env.GITHUB_BACKUP_DISPATCH_TOKEN;
  if (!token) {
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        'Token GITHUB_BACKUP_DISPATCH_TOKEN belum dikonfigurasi pada environment server.',
        503,
      ),
    );
  }

  const repo = env.GITHUB_BACKUP_WORKFLOW_REPO;
  const workflow = 'supabase-db-backup.yml';
  const drill = Boolean(input?.drill);

  let res: Response;
  try {
    res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main', inputs: { drill: String(drill) } }),
    });
  } catch (error) {
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        error instanceof Error ? error.message : 'Gagal menghubungi GitHub Actions API.',
        502,
      ),
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        `GitHub Actions menolak permintaan backup (HTTP ${res.status})${text ? `: ${text.slice(0, 120)}` : ''}.`,
        502,
      ),
    );
  }

  const triggeredAt = new Date().toISOString();
  serverLogger.info('Dispatched manual full DB backup workflow', { repo, workflow, drill });
  return ok({ triggeredAt, workflow, repo, drill });
}

export function verifyBackupReportHmac(input: {
  timestampHeader: string | null;
  signatureHeader: string | null;
  rawBody: string;
  secret: string;
  nowEpochSeconds?: number;
}): boolean {
  if (!input.timestampHeader || !input.signatureHeader) return false;
  const ts = Number(input.timestampHeader.trim());
  if (!Number.isInteger(ts)) return false;

  const nowSec = input.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > REPLAY_WINDOW_SECONDS) return false;

  const expected = createHmac('sha256', input.secret)
    .update(`${input.timestampHeader.trim()}.${input.rawBody}`)
    .digest('hex')
    .toLowerCase();
  const actual = input.signatureHeader.trim().toLowerCase();

  const a = Buffer.from(actual, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function recordDbBackupReportUseCase(input: {
  timestampHeader: string | null;
  signatureHeader: string | null;
  rawBody: string;
}): Promise<Result<{ runId: string }, AppError>> {
  const { BACKUP_REPORT_SECRET } = getServerEnv();
  if (!BACKUP_REPORT_SECRET) {
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        'BACKUP_REPORT_SECRET belum dikonfigurasi di server.',
        503,
      ),
    );
  }

  const validSig = verifyBackupReportHmac({
    timestampHeader: input.timestampHeader,
    signatureHeader: input.signatureHeader,
    rawBody: input.rawBody,
    secret: BACKUP_REPORT_SECRET,
  });
  if (!validSig) {
    return err(appError(ERROR_CODES.UNAUTHORIZED, 'Tanda tangan HMAC backup tidak valid.', 401));
  }

  let decodedJson: unknown;
  try {
    decodedJson = JSON.parse(input.rawBody);
  } catch {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Payload JSON backup tidak valid.', 400));
  }

  const parsed = backupReportPayloadSchema.safeParse(decodedJson);
  if (!parsed.success) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        parsed.error.issues[0]?.message ?? 'Struktur laporan backup tidak valid.',
        400,
      ),
    );
  }

  const d = parsed.data;
  const db = getDb();

  await db
    .insert(dbBackupRuns)
    .values({
      runId: d.runId,
      status: d.status,
      stage: d.stage,
      errorMessage: d.error?.trim() || null,
      warnings: d.warnings?.trim() || null,
      fileName: d.fileName?.trim() || null,
      sha256: d.sha256?.trim() || null,
      dbSizeBytes: d.dbSizeBytes ?? null,
      dumpBytes: d.dumpBytes ?? null,
      encryptedBytes: d.encryptedBytes ?? null,
      driveBackupBytes: d.driveBackupBytes ?? null,
      driveFreeBytes: d.driveFreeBytes ?? null,
      drillPassed: d.drill?.passed ?? null,
      runUrl: d.runUrl?.trim() || null,
      startedAt: new Date(d.startedAt),
      finishedAt: new Date(d.finishedAt),
      durationSeconds: d.durationSeconds,
    })
    .onConflictDoUpdate({
      target: dbBackupRuns.runId,
      set: {
        status: d.status,
        stage: d.stage,
        errorMessage: d.error?.trim() || null,
        warnings: d.warnings?.trim() || null,
        fileName: d.fileName?.trim() || null,
        sha256: d.sha256?.trim() || null,
        dbSizeBytes: d.dbSizeBytes ?? null,
        dumpBytes: d.dumpBytes ?? null,
        encryptedBytes: d.encryptedBytes ?? null,
        driveBackupBytes: d.driveBackupBytes ?? null,
        driveFreeBytes: d.driveFreeBytes ?? null,
        drillPassed: d.drill?.passed ?? null,
        runUrl: d.runUrl?.trim() || null,
        startedAt: new Date(d.startedAt),
        finishedAt: new Date(d.finishedAt),
        durationSeconds: d.durationSeconds,
      },
    });

  serverLogger.info('Recorded GitHub Actions DB backup run report', {
    runId: d.runId,
    status: d.status,
    stage: d.stage,
  });

  return ok({ runId: d.runId });
}
