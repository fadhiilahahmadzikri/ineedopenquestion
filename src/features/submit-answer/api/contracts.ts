import { z } from 'zod';
import { signedUploadInstructionSchema, storageProviderSchema } from '@/shared/api';
import {
  CAPTURE_STRATEGY_VALUES,
  INPUT_METHOD_VALUES,
  TEXT_ANSWER_MAX_LENGTH,
} from '@/shared/config';

export const transcriptStatusEnumSchema = z.enum(['none', 'pending', 'done', 'failed']);

export const audioUploadRequestSchema = z.strictObject({
  answerId: z.uuid(),
  mime: z.string().min(1).max(100),
  sizeBytes: z.number().int().min(1).max(20 * 1024 * 1024),
});

export const audioUploadResponseSchema = signedUploadInstructionSchema;

export const transcribeRequestSchema = z.strictObject({
  answerId: z.uuid(),
  provider: storageProviderSchema,
  audioPath: z.string().min(1),
  questionId: z.string().min(1),
  mime: z.string().min(1).max(100).optional(),
});

export const transcribeResponseSchema = z.strictObject({
  transcript: z.string(),
  confidence: z.number().min(0).max(1).nullable(),
});

export const commitAnswerRequestSchema = z
  .strictObject({
    answerId: z.uuid(),
    questionId: z.string().min(1),
    inputMethod: z.enum(INPUT_METHOD_VALUES),
    polarity: z.enum(['positive', 'negative']).nullable(),
    transcript: z.string().max(TEXT_ANSWER_MAX_LENGTH).nullable(),
    transcriptSource: z.enum(['web_speech', 'server_stt', 'none']),
    transcriptConfidence: z.number().min(0).max(1).nullable(),
    audio: z
      .strictObject({
        provider: storageProviderSchema,
        path: z.string().min(1),
        mime: z.string().min(1),
        durationMs: z.number().int().min(0),
        sizeBytes: z.number().int().min(0),
      })
      .nullable(),
    capture: z.strictObject({
      strategy: z.enum(CAPTURE_STRATEGY_VALUES),
      degradedReason: z.string().nullable(),
    }),
  })
  .superRefine((val, ctx) => {
    if (val.inputMethod === 'text') {
      if (!val.transcript?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['transcript'],
          message: 'Typed text response must not be empty.',
        });
      }
      if (val.audio !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['audio'],
          message: 'Text answers must not attach an audio file.',
        });
      }
    }
  });

export const commitAnswerResponseSchema = z.strictObject({
  nextQuestionId: z.string().min(1),
  complete: z.boolean(),
  supersededQuestionIds: z.array(z.string()),
  transcriptStatus: transcriptStatusEnumSchema,
});

export type AudioUploadRequest = z.infer<typeof audioUploadRequestSchema>;
export type AudioUploadResponse = z.infer<typeof audioUploadResponseSchema>;
export type TranscribeRequest = z.infer<typeof transcribeRequestSchema>;
export type TranscribeResponse = z.infer<typeof transcribeResponseSchema>;
export type CommitAnswerRequest = z.infer<typeof commitAnswerRequestSchema>;
export type CommitAnswerResponse = z.infer<typeof commitAnswerResponseSchema>;
