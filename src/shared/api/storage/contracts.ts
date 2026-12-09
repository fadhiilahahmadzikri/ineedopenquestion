import { z } from 'zod';

export const STORAGE_PROVIDERS = ['r2', 'supabase'] as const;
export type StorageProviderId = (typeof STORAGE_PROVIDERS)[number];
export type StorageMediaKind = 'audio' | 'image';

export const storageProviderSchema = z.enum(STORAGE_PROVIDERS);

export const signedUploadInstructionSchema = z.discriminatedUnion('strategy', [
  z.strictObject({
    strategy: z.literal('http_put'),
    provider: storageProviderSchema,
    path: z.string().min(1),
    url: z.url(),
    headers: z.record(z.string(), z.string()),
  }),
  z.strictObject({
    strategy: z.literal('supabase_signed'),
    provider: storageProviderSchema,
    bucket: z.string().min(1),
    path: z.string().min(1),
    token: z.string().min(1),
  }),
]);

export type SignedUploadInstruction = z.infer<typeof signedUploadInstructionSchema>;

export interface StorageProviderStatus {
  id: StorageProviderId;
  configured: boolean;
  missingKeys: string[];
}

export function extensionForImageMime(mime: string): string {
  const normalized = mime.split(';')[0]?.trim().toLowerCase() ?? 'image/webp';
  switch (normalized) {
    case 'image/webp':
      return 'webp';
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg';
    case 'image/png':
      return 'png';
    default:
      return 'webp';
  }
}
