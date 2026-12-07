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
});

export async function fetchSystemMonitorOverviewClient(): Promise<SystemMonitorOverview> {
  return fetchJson(API_ROUTES.ADMIN_SYSTEM_STATUS, systemOverviewSchema, { method: 'GET' });
}

export async function pingKeepaliveNowClient(): Promise<KeepaliveStatus> {
  return fetchJson(API_ROUTES.ADMIN_SYSTEM_KEEPALIVE_PING, keepaliveStatusSchema, {
    method: 'POST',
  });
}
