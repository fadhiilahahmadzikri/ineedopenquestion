import { z } from 'zod';
import { createZodValidationPipeline } from '@/shared/model';

export const START_FIELD_LIMITS = {
  RESPONDENT_NAME_MAX: 80,
} as const;

export const respondentNameSchema = z
  .string()
  .trim()
  .max(
    START_FIELD_LIMITS.RESPONDENT_NAME_MAX,
    `Nama panggilan maksimal ${START_FIELD_LIMITS.RESPONDENT_NAME_MAX} karakter.`,
  );

export const consentFormSchema = z.object({
  respondentName: respondentNameSchema,
});

export const consentFormPipeline = createZodValidationPipeline(consentFormSchema);
