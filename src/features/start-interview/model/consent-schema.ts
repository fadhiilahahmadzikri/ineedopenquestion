import { z } from 'zod';
import { RESPONDENT_AGE_LIMITS } from '@/shared/config';
import { getDictionary } from '@/shared/i18n';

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

/**
 * Parses an optional respondent age string (digits only) into a bounded integer year count.
 */
export function parseOptionalRespondentAge(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return undefined;
  const age = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(age) || age < RESPONDENT_AGE_LIMITS.MIN || age > RESPONDENT_AGE_LIMITS.MAX) {
    return undefined;
  }
  return age;
}

export function createRespondentAgeInputSchema(invalidMessage: string) {
  return z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      if (!val) return;
      if (!/^\d+$/.test(val)) {
        ctx.addIssue({ code: 'custom', message: invalidMessage });
        return;
      }
      const age = Number.parseInt(val, 10);
      if (age < RESPONDENT_AGE_LIMITS.MIN || age > RESPONDENT_AGE_LIMITS.MAX) {
        ctx.addIssue({ code: 'custom', message: invalidMessage });
      }
    });
}

export function createConsentFormSchema(locale = 'id-ID') {
  const t = getDictionary(locale);
  const invalidAgeMsg = t.respondentAgeInvalidHint(
    RESPONDENT_AGE_LIMITS.MIN,
    RESPONDENT_AGE_LIMITS.MAX,
  );
  return z.object({
    respondentName: respondentNameSchema,
    respondentAge: createRespondentAgeInputSchema(invalidAgeMsg),
  });
}
