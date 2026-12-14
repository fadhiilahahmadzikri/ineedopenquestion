import { z } from 'zod';
import { fetchJson, storageProviderSchema, type StorageProviderId } from '@/shared/api';
import {
  API_ROUTES,
  ARCHIVE_STAGE_KEYS,
  type ArchiveBatchMilestone,
} from '@/shared/config';
import type {
  ArchiveBatchEnqueueResult,
  ArchiveBatchRunResult,
  ArchiveBatchSummary,
  DiscoveredTelegramChat,
  MaskedDestination,
} from '../model/types';
import type {
  CreateDestinationInput,
  PurgeBackedUpSessionsInput,
  RunArchiveBatchInput,
  UpdateDestinationInput,
} from './contracts';

const maskedDestinationMetaSchema = z.object({
  username: z.string().optional(),
  chatId: z.string().optional(),
  threadId: z.number().optional(),
  folderName: z.string().optional(),
  accountEmail: z.string().optional(),
  urlHost: z.string().optional(),
});

const maskedDestinationSchema: z.ZodType<MaskedDestination> = z.object({
  id: z.string(),
  name: z.string(),
  platform: z.enum(['discord_webhook', 'telegram_bot', 'generic_webhook', 'google_drive']),
  maskedTarget: z.string(),
  isEnabled: z.boolean(),
  credentialHealthy: z.boolean().optional(),
  meta: maskedDestinationMetaSchema.optional(),
  createdAt: z.string(),
});

const storageProviderQuotaSchema = z.object({
  audioFileCount: z.number(),
  audioBytes: z.number(),
  selfieFileCount: z.number(),
  selfieBytes: z.number(),
  totalBytes: z.number(),
});

const storageStatsSchema = z.object({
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
});

const dbQuotaStatsSchema = z.object({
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
});

const archiveBatchMilestoneSchema: z.ZodType<ArchiveBatchMilestone> = z.object({
  stage: z.enum(ARCHIVE_STAGE_KEYS),
  status: z.enum(['pending', 'in_progress', 'done', 'failed']),
  startedAt: z.string(),
  finishedAt: z.string().nullable().optional(),
  detail: z.string().nullable().optional(),
});

const batchSummarySchema: z.ZodType<ArchiveBatchSummary> = z.object({
  id: z.string(),
  interviewId: z.string().nullable(),
  destinationIds: z.array(z.string()),
  status: z.enum(['sending', 'sent', 'completed', 'failed']),
  fileCount: z.number(),
  totalAudioBytes: z.number(),
  zipPartCount: z.number(),
  deletedFromStorage: z.boolean(),
  errorMessage: z.string().nullable(),
  currentStage: z.enum(ARCHIVE_STAGE_KEYS).nullable().optional(),
  milestones: z.array(archiveBatchMilestoneSchema).optional(),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
});

const overviewResponseSchema = z.object({
  stats: storageStatsSchema,
  dbStats: dbQuotaStatsSchema,
  destinations: z.array(maskedDestinationSchema),
  batches: z.array(batchSummarySchema),
  interviews: z.array(
    z.object({
      id: z.string(),
      tenantId: z.string().optional(),
      tenantName: z.string().optional(),
      slug: z.string(),
      title: z.string(),
      description: z.string().nullable(),
      status: z.enum(['draft', 'published', 'archived']),
      questionCount: z.number(),
      estimatedMinutes: z.number(),
      sessionCount: z.number(),
      completedCount: z.number(),
      activeWebhookCount: z.number(),
      updatedAt: z.string(),
    }),
  ),
  interviewLinks: z.array(
    z.object({
      interviewId: z.string(),
      destinationId: z.string(),
      isActive: z.boolean(),
    }),
  ),
  pendingCounts: z.record(
    z.string(),
    z.object({
      files: z.number(),
      bytes: z.number(),
    }),
  ),
});

const discoverTelegramResponseSchema = z.object({
  chats: z.array(
    z.object({
      chatId: z.string(),
      chatType: z.enum(['private', 'group', 'supergroup', 'channel', 'unknown']),
      title: z.string(),
      username: z.string().nullable(),
      threadId: z.number().nullable(),
    }),
  ),
});

const batchRunResultSchema: z.ZodType<ArchiveBatchRunResult> = z.object({
  batchId: z.string(),
  archivedCount: z.number(),
  deletedCount: z.number(),
  freedBytes: z.number(),
  partsSent: z.number(),
  missingFromStorageCount: z.number(),
  remainingFiles: z.number(),
  remainingBytes: z.number(),
});

const batchEnqueueResultSchema: z.ZodType<ArchiveBatchEnqueueResult> = z.object({
  queued: z.boolean(),
  batch: batchSummarySchema.nullable(),
  runResult: batchRunResultSchema,
});

const purgeResponseSchema = z.object({
  deletedCount: z.number(),
  deletedOrphanCount: z.number(),
  protectedActiveSessionsCount: z.number(),
  stats: storageStatsSchema,
});

const purgeSessionsResponseSchema = z.object({
  deletedSessions: z.number(),
  deletedAnswers: z.number(),
  deletedAudioFiles: z.number(),
  protectedActiveSessionsCount: z.number(),
  stats: storageStatsSchema,
  dbStats: dbQuotaStatsSchema,
});

export type ArchiveOverviewData = z.infer<typeof overviewResponseSchema>;

const storageConfigResponseSchema = z.object({
  activeProvider: storageProviderSchema,
  updatedAt: z.string().nullable(),
  configError: z.string().nullable(),
  providers: z.array(
    z.object({
      id: storageProviderSchema,
      configured: z.boolean(),
      missingKeys: z.array(z.string()),
    }),
  ),
});

export type AdminStorageConfigDto = z.infer<typeof storageConfigResponseSchema>;

export async function fetchStorageConfigClient(): Promise<AdminStorageConfigDto> {
  return fetchJson(API_ROUTES.ADMIN_STORAGE_CONFIG, storageConfigResponseSchema, {
    method: 'GET',
  });
}

export async function updateStorageConfigClient(
  activeProvider: StorageProviderId,
): Promise<AdminStorageConfigDto> {
  return fetchJson(API_ROUTES.ADMIN_STORAGE_CONFIG, storageConfigResponseSchema, {
    method: 'PATCH',
    body: JSON.stringify({ activeProvider }),
  });
}

export async function fetchArchiveOverviewClient(tenantId?: string): Promise<ArchiveOverviewData> {
  const url =
    tenantId && tenantId.trim()
      ? `${API_ROUTES.ADMIN_ARCHIVE_OVERVIEW}?tenantId=${encodeURIComponent(tenantId.trim())}`
      : API_ROUTES.ADMIN_ARCHIVE_OVERVIEW;
  return fetchJson(url, overviewResponseSchema, {
    method: 'GET',
  });
}

export async function createDestinationClient(
  input: CreateDestinationInput,
  tenantId?: string,
): Promise<MaskedDestination> {
  const url =
    tenantId && tenantId.trim()
      ? `${API_ROUTES.ADMIN_ARCHIVE_DESTINATIONS}?tenantId=${encodeURIComponent(tenantId.trim())}`
      : API_ROUTES.ADMIN_ARCHIVE_DESTINATIONS;
  return fetchJson(url, maskedDestinationSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function toggleDestinationClient(
  destinationId: string,
  isEnabled: boolean,
): Promise<MaskedDestination> {
  return updateDestinationClient(destinationId, { isEnabled });
}

export async function updateDestinationClient(
  destinationId: string,
  input: UpdateDestinationInput,
): Promise<MaskedDestination> {
  return fetchJson(API_ROUTES.ADMIN_ARCHIVE_DESTINATION(destinationId), maskedDestinationSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteDestinationClient(destinationId: string): Promise<void> {
  await fetchJson(API_ROUTES.ADMIN_ARCHIVE_DESTINATION(destinationId), z.undefined(), {
    method: 'DELETE',
  });
}

export async function testDestinationClient(destinationId: string): Promise<void> {
  await fetchJson(
    API_ROUTES.ADMIN_ARCHIVE_DESTINATION_TEST(destinationId),
    z.object({ ok: z.literal(true) }),
    { method: 'POST' },
  );
}

export async function discoverTelegramChatsClient(
  botToken: string,
): Promise<DiscoveredTelegramChat[]> {
  const res = await fetchJson(
    API_ROUTES.ADMIN_ARCHIVE_TELEGRAM_DISCOVER,
    discoverTelegramResponseSchema,
    {
      method: 'POST',
      body: JSON.stringify({ botToken }),
    },
  );
  return res.chats;
}

export async function runArchiveBatchClient(
  input: RunArchiveBatchInput,
  options?: { signal?: AbortSignal },
): Promise<ArchiveBatchRunResult> {
  return fetchJson(API_ROUTES.ADMIN_ARCHIVE_BATCHES, batchRunResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
    ...(options?.signal ? { signal: options.signal } : {}),
  });
}

export async function queueArchiveBatchClient(
  input: RunArchiveBatchInput,
  options?: { signal?: AbortSignal },
): Promise<ArchiveBatchEnqueueResult> {
  return fetchJson(API_ROUTES.ADMIN_ARCHIVE_BATCHES, batchEnqueueResultSchema, {
    method: 'POST',
    body: JSON.stringify({ ...input, async: true }),
    ...(options?.signal ? { signal: options.signal } : {}),
  });
}

export async function purgeArchivedStorageClient(target?: {
  provider: StorageProviderId;
  mediaCategory: 'audio' | 'selfie';
}): Promise<z.infer<typeof purgeResponseSchema>> {
  return fetchJson(API_ROUTES.ADMIN_ARCHIVE_PURGE, purgeResponseSchema, {
    method: 'POST',
    ...(target ? { body: JSON.stringify(target) } : {}),
  });
}

export async function purgeBackedUpSessionsClient(
  input: PurgeBackedUpSessionsInput,
): Promise<z.infer<typeof purgeSessionsResponseSchema>> {
  return fetchJson(API_ROUTES.ADMIN_ARCHIVE_PURGE_SESSIONS, purgeSessionsResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
