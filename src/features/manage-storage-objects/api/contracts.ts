import { z } from 'zod';
import {
  storageProviderSchema,
  type StorageMediaKind,
  type StorageProviderId,
} from '@/shared/api';
import type { SessionStatus } from '@/shared/config';

export const storageMediaKindSchema = z.enum(['audio', 'image']);

const TARGET_KEY_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    if (value.charCodeAt(i) < 32) return true;
  }
  return false;
}

export function isValidSafeReadKey(raw: string): boolean {
  if (!raw || raw.length > 512) return false;
  if (raw.startsWith('/') || raw.includes('\\') || hasControlChar(raw)) return false;
  const parts = raw.split('/');
  return parts.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
}

export function normalizeTargetObjectKey(raw: string): string | null {
  const trimmed = raw.trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.length > 512) return null;
  if (trimmed.includes('\\') || hasControlChar(trimmed)) return null;
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  for (const seg of parts) {
    if (seg === '.' || seg === '..' || !TARGET_KEY_SEGMENT_RE.test(seg)) {
      return null;
    }
  }
  return parts.join('/');
}

const safeReadKeySchema = z
  .string()
  .min(1)
  .max(512)
  .refine((val) => isValidSafeReadKey(val), {
    message: 'Path objek tidak valid.',
  });

const safeTargetKeySchema = z
  .string()
  .min(1)
  .max(512)
  .transform((val, ctx) => {
    const normalized = normalizeTargetObjectKey(val);
    if (!normalized) {
      ctx.addIssue({
        code: 'custom',
        message: 'Path tujuan hanya boleh berisi huruf, angka, titik, garis bawah, strip, atau "/".',
      });
      return z.NEVER;
    }
    return normalized;
  });

export const createAdminObjectUploadSchema = z.strictObject({
  provider: storageProviderSchema,
  kind: storageMediaKindSchema,
  targetKey: safeTargetKeySchema.optional(),
  filename: z.string().trim().min(1).max(160),
  mime: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().positive(),
  overwrite: z.boolean().optional().default(false),
});

export type CreateAdminObjectUploadInput = z.infer<typeof createAdminObjectUploadSchema>;

export const updateAdminObjectSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('rename'),
    provider: storageProviderSchema,
    kind: storageMediaKindSchema,
    key: safeReadKeySchema,
    newKey: safeTargetKeySchema,
  }),
  z.strictObject({
    action: z.literal('sync_after_replace'),
    provider: storageProviderSchema,
    kind: storageMediaKindSchema,
    key: safeReadKeySchema,
    mime: z.string().trim().min(3).max(120),
  }),
]);

export type UpdateAdminObjectInput = z.infer<typeof updateAdminObjectSchema>;

export const purgeDriverObjectsSchema = z.strictObject({
  provider: storageProviderSchema,
  items: z
    .array(
      z.strictObject({
        kind: storageMediaKindSchema,
        key: safeReadKeySchema,
      }),
    )
    .min(1)
    .max(200),
});

export type PurgeDriverObjectsInput = z.infer<typeof purgeDriverObjectsSchema>;

export interface DriverObjectDbRef {
  entity: 'answer' | 'session';
  id: string;
  sessionId: string;
  sessionStatus: SessionStatus;
  interviewId: string;
  interviewTitle: string;
  archivedAt: string | null;
}

export interface DriverObjectItem {
  provider: StorageProviderId;
  kind: StorageMediaKind;
  key: string;
  sizeBytes: number;
  lastModifiedAt: string;
  previewUrl: string;
  downloadUrl: string;
  dbRef: DriverObjectDbRef | null;
}

export interface DriverObjectsListResponse {
  provider: StorageProviderId;
  items: DriverObjectItem[];
  bucketErrors: {
    audio: string | null;
    image: string | null;
  };
}

export interface UpdateDriverObjectResult {
  provider: StorageProviderId;
  kind: StorageMediaKind;
  key: string;
  updatedDbCount: number;
}

export interface PurgeDriverObjectsResult {
  provider: StorageProviderId;
  deletedCount: number;
  unlinkedAnswersCount: number;
  unlinkedSessionsCount: number;
}
