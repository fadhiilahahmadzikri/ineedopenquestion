import { z } from 'zod';
import {
  fetchJson,
  signedUploadInstructionSchema,
  storageProviderSchema,
  uploadBlobWithInstruction,
  type StorageMediaKind,
  type StorageProviderId,
} from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import type {
  DriverObjectsListResponse,
  PurgeDriverObjectsResult,
  UpdateDriverObjectResult,
} from './contracts';

const dbRefSchema = z.object({
  entity: z.enum(['answer', 'session']),
  id: z.string(),
  sessionId: z.string(),
  sessionStatus: z.enum(['in_progress', 'completed', 'abandoned']),
  interviewId: z.string(),
  interviewTitle: z.string(),
  archivedAt: z.string().nullable(),
});

const driverObjectItemSchema = z.object({
  provider: storageProviderSchema,
  kind: z.enum(['audio', 'image']),
  key: z.string(),
  sizeBytes: z.number(),
  lastModifiedAt: z.string(),
  previewUrl: z.string(),
  downloadUrl: z.string(),
  dbRef: dbRefSchema.nullable(),
});

const listResponseSchema: z.ZodType<DriverObjectsListResponse> = z.object({
  provider: storageProviderSchema,
  items: z.array(driverObjectItemSchema),
  bucketErrors: z.object({
    audio: z.string().nullable(),
    image: z.string().nullable(),
  }),
});

const updateResultSchema: z.ZodType<UpdateDriverObjectResult> = z.object({
  provider: storageProviderSchema,
  kind: z.enum(['audio', 'image']),
  key: z.string(),
  updatedDbCount: z.number(),
});

const purgeResultSchema: z.ZodType<PurgeDriverObjectsResult> = z.object({
  provider: storageProviderSchema,
  deletedCount: z.number(),
  unlinkedAnswersCount: z.number(),
  unlinkedSessionsCount: z.number(),
});

export function fetchStorageDriverObjectsClient(
  provider: StorageProviderId,
): Promise<DriverObjectsListResponse> {
  return fetchJson(API_ROUTES.ADMIN_STORAGE_OBJECTS(provider), listResponseSchema);
}

export async function uploadStorageDriverObjectClient(input: {
  provider: StorageProviderId;
  kind: StorageMediaKind;
  file: File;
  targetKey?: string;
  overwrite?: boolean;
}): Promise<UpdateDriverObjectResult> {
  const mime = input.file.type || (input.kind === 'audio' ? 'audio/webm' : 'image/webp');
  const instruction = await fetchJson(
    API_ROUTES.ADMIN_STORAGE_OBJECTS_UPLOAD_URL,
    signedUploadInstructionSchema,
    {
      method: 'POST',
      body: JSON.stringify({
        provider: input.provider,
        kind: input.kind,
        targetKey: input.targetKey?.trim() ? input.targetKey.trim() : undefined,
        filename: input.file.name || `upload-${Date.now()}`,
        mime,
        sizeBytes: input.file.size,
        overwrite: Boolean(input.overwrite),
      }),
    },
  );

  await uploadBlobWithInstruction(instruction, input.file, mime);

  return fetchJson(API_ROUTES.ADMIN_STORAGE_OBJECTS_UPDATE, updateResultSchema, {
    method: 'PATCH',
    body: JSON.stringify({
      action: 'sync_after_replace',
      provider: input.provider,
      kind: input.kind,
      key: instruction.path,
      mime,
    }),
  });
}

export function renameStorageDriverObjectClient(input: {
  provider: StorageProviderId;
  kind: StorageMediaKind;
  key: string;
  newKey: string;
}): Promise<UpdateDriverObjectResult> {
  return fetchJson(API_ROUTES.ADMIN_STORAGE_OBJECTS_UPDATE, updateResultSchema, {
    method: 'PATCH',
    body: JSON.stringify({
      action: 'rename',
      provider: input.provider,
      kind: input.kind,
      key: input.key,
      newKey: input.newKey,
    }),
  });
}

export function purgeStorageDriverObjectsClient(input: {
  provider: StorageProviderId;
  items: Array<{ kind: StorageMediaKind; key: string }>;
}): Promise<PurgeDriverObjectsResult> {
  return fetchJson(API_ROUTES.ADMIN_STORAGE_OBJECTS_PURGE, purgeResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
