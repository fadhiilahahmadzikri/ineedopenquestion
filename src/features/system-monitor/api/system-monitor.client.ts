import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import type { KeepaliveStatus, SystemMonitorOverview } from '../model/types';

const keepaliveStatusSchema: z.ZodType<KeepaliveStatus> = z.object({
  lastPingAt: z.string(),
  pingCount: z.number(),
  ageHours: z.number(),
  stale: z.boolean(),
});

const storageProviderQuotaSchema = z.object({
  audioFileCount: z.number(),
  audioBytes: z.number(),
  selfieFileCount: z.number(),
  selfieBytes: z.number(),
  totalBytes: z.number(),
});

const systemOverviewSchema: z.ZodType<SystemMonitorOverview> = z.object({
  storage: z.object({
    storedFileCount: z.number(),
    storedTotalBytes: z.number(),
    unarchivedCompletedCount: z.number(),
    unarchivedCompletedBytes: z.number(),
    unarchivedAbandonedCount: z.number(),
    unarchivedAbandonedBytes: z.number(),
    unarchivedInProgressCount: z.number(),
    unarchivedInProgressBytes: z.number(),
    archivedStillInStorageCount: z.number(),
    archivedStillInStorageBytes: z.number(),
    byProvider: z.object({
      r2: storageProviderQuotaSchema,
      supabase: storageProviderQuotaSchema,
    }),
  }),
  database: z.object({
    databaseBytes: z.number(),
    quotaBytes: z.number(),
    publicSchemaBytes: z.number(),
    systemOverheadBytes: z.number(),
    tableSizes: z.array(
      z.object({
        tableName: z.string(),
        totalBytes: z.number(),
        rowEstimate: z.number(),
      }),
    ),
    purgeableBackedUpSessionsCount: z.number(),
    purgeableBackedUpAnswersCount: z.number(),
    purgeableBackedUpAudioPathsCount: z.number(),
    activeLiveSessionsCount: z.number(),
  }),
  keepalive: keepaliveStatusSchema.nullable(),
  backupRuns: z.array(
    z.object({
      id: z.string(),
      runId: z.string(),
      status: z.enum(['success', 'failed']),
      stage: z.string(),
      errorMessage: z.string().nullable(),
      warnings: z.string().nullable(),
      fileName: z.string().nullable(),
      sha256: z.string().nullable(),
      dbSizeBytes: z.number().nullable(),
      dumpBytes: z.number().nullable(),
      encryptedBytes: z.number().nullable(),
      driveBackupBytes: z.number().nullable(),
      driveFreeBytes: z.number().nullable(),
      drillPassed: z.boolean().nullable(),
      runUrl: z.string().nullable(),
      startedAt: z.string(),
      finishedAt: z.string(),
      durationSeconds: z.number(),
      stale: z.boolean(),
    }),
  ),
  groqBudget: z.object({
    configured: z.boolean(),
    limits: z.object({
      model: z.enum(['whisper-large-v3', 'whisper-large-v3-turbo']),
      headroomPct: z.number(),
      rpmLimit: z.number(),
      rpmEffective: z.number(),
      rpdLimit: z.number(),
      rpdEffective: z.number(),
      ashLimit: z.number(),
      ashEffective: z.number(),
      asdLimit: z.number(),
      asdEffective: z.number(),
    }),
    used: z.object({
      rpm: z.number(),
      rpd: z.number(),
      ashSeconds: z.number(),
      asdSeconds: z.number(),
    }),
    remaining: z.object({
      rpm: z.number(),
      rpd: z.number(),
      ashSeconds: z.number(),
      asdSeconds: z.number(),
    }),
    pausedUntil: z.string().nullable(),
    last429At: z.string().nullable(),
    lastReason: z.string().nullable(),
    cacheStats: z.object({
      entriesCount: z.number(),
      totalHits: z.number(),
      savedBilledSeconds: z.number(),
    }),
    recentAttempts: z.array(
      z.object({
        id: z.string(),
        model: z.string(),
        statusCode: z.number(),
        billedSeconds: z.number(),
        latencyMs: z.number(),
        errorCode: z.string().nullable(),
        createdAt: z.string(),
      }),
    ),
  }),
});

export async function fetchSystemMonitorOverviewClient(): Promise<SystemMonitorOverview> {
  return fetchJson(API_ROUTES.ADMIN_SYSTEM_STATUS, systemOverviewSchema, { method: 'GET' });
}

const backupTriggerResponseSchema = z.object({
  triggeredAt: z.string(),
  workflow: z.string(),
  repo: z.string(),
  drill: z.boolean(),
});

export async function pingKeepaliveNowClient(): Promise<KeepaliveStatus> {
  return fetchJson(API_ROUTES.ADMIN_SYSTEM_KEEPALIVE_PING, keepaliveStatusSchema, {
    method: 'POST',
  });
}

export async function triggerDbBackupClient(drill = false) {
  return fetchJson(API_ROUTES.ADMIN_SYSTEM_BACKUP_TRIGGER, backupTriggerResponseSchema, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ drill }),
  });
}
