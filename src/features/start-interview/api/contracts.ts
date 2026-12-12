import { z } from 'zod';
import { INTERVIEW_SLUG_REGEX } from '@/entities/interview';
import { RESPONDENT_AGE_LIMITS } from '@/shared/config';
import { respondentNameSchema } from '../model/consent-schema';

const respondentAgeSchema = z
  .number()
  .int()
  .min(RESPONDENT_AGE_LIMITS.MIN)
  .max(RESPONDENT_AGE_LIMITS.MAX);

export const startSessionRequestSchema = z.strictObject({
  slug: z.string().regex(INTERVIEW_SLUG_REGEX),
  consent: z.strictObject({
    version: z.string().min(1),
  }),
  capability: z.record(z.string(), z.unknown()).default({}),
  metadata: z
    .object({
      respondentName: respondentNameSchema.optional(),
      respondentAge: respondentAgeSchema.optional(),
    })
    .catchall(z.unknown())
    .optional(),
});

export const startSessionResponseSchema = z.strictObject({
  sessionId: z.uuid(),
});

export type StartSessionRequest = z.infer<typeof startSessionRequestSchema>;
export type StartSessionResponse = z.infer<typeof startSessionResponseSchema>;
