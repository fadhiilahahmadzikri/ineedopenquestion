import { z } from 'zod';
import { ALLOWED_IMAGE_MIMES, SELFIE_MAX_BYTES } from '@/shared/config';
import { signedUploadInstructionSchema, storageProviderSchema } from '@/shared/api';

export const selfieUploadRequestSchema = z.strictObject({
  mime: z.enum(ALLOWED_IMAGE_MIMES),
  sizeBytes: z.number().int().min(1).max(SELFIE_MAX_BYTES),
});

export const selfieUploadResponseSchema = signedUploadInstructionSchema;

export const selfieCommitRequestSchema = z.strictObject({
  provider: storageProviderSchema,
  path: z.string().min(1),
});

export const selfieCommitResponseSchema = z.strictObject({
  selfieCapturedAt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sizeBytes: z.number().int().positive(),
  mime: z.string().min(1),
});

export type SelfieUploadRequest = z.infer<typeof selfieUploadRequestSchema>;
export type SelfieUploadResponse = z.infer<typeof selfieUploadResponseSchema>;
export type SelfieCommitRequest = z.infer<typeof selfieCommitRequestSchema>;
export type SelfieCommitResponse = z.infer<typeof selfieCommitResponseSchema>;
