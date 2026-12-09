import { z } from 'zod';
import { SOCIAL_LINK_LIMITS } from '@/shared/config';
import type { SocialPlatformKey } from '../lib/detect-platform';

export interface SocialLinkRecord {
  id: string;
  title: string;
  subtitle: string | null;
  url: string;
  platformKey: SocialPlatformKey;
  sortOrder: number;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export const socialLinkRecordSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  url: z.string(),
  platformKey: z.custom<SocialPlatformKey>((v) => typeof v === 'string'),
  sortOrder: z.number(),
  isEnabled: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const httpUrlSchema = z
  .string()
  .trim()
  .min(1, 'Tautan URL wajib diisi.')
  .max(SOCIAL_LINK_LIMITS.URL_MAX, `URL maksimal ${SOCIAL_LINK_LIMITS.URL_MAX} karakter.`)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'URL harus diawali https:// atau http:// dan berformat valid.');

export const createSocialLinkSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(SOCIAL_LINK_LIMITS.TITLE_MIN, 'Judul tautan wajib diisi.')
    .max(
      SOCIAL_LINK_LIMITS.TITLE_MAX,
      `Judul tautan maksimal ${SOCIAL_LINK_LIMITS.TITLE_MAX} karakter.`,
    ),
  subtitle: z
    .string()
    .trim()
    .max(
      SOCIAL_LINK_LIMITS.SUBTITLE_MAX,
      `Subjudul maksimal ${SOCIAL_LINK_LIMITS.SUBTITLE_MAX} karakter.`,
    )
    .optional(),
  url: httpUrlSchema,
  sortOrder: z
    .number()
    .int('Urutan harus bilangan bulat.')
    .min(0, 'Urutan minimal 0.')
    .max(SOCIAL_LINK_LIMITS.SORT_ORDER_MAX, `Urutan maksimal ${SOCIAL_LINK_LIMITS.SORT_ORDER_MAX}.`)
    .optional(),
  isEnabled: z.boolean().optional(),
});

export const updateSocialLinkSchema = z
  .strictObject({
    title: z
      .string()
      .trim()
      .min(SOCIAL_LINK_LIMITS.TITLE_MIN, 'Judul tautan wajib diisi.')
      .max(
        SOCIAL_LINK_LIMITS.TITLE_MAX,
        `Judul tautan maksimal ${SOCIAL_LINK_LIMITS.TITLE_MAX} karakter.`,
      )
      .optional(),
    subtitle: z
      .string()
      .trim()
      .max(
        SOCIAL_LINK_LIMITS.SUBTITLE_MAX,
        `Subjudul maksimal ${SOCIAL_LINK_LIMITS.SUBTITLE_MAX} karakter.`,
      )
      .nullable()
      .optional(),
    url: httpUrlSchema.optional(),
    sortOrder: z
      .number()
      .int('Urutan harus bilangan bulat.')
      .min(0, 'Urutan minimal 0.')
      .max(
        SOCIAL_LINK_LIMITS.SORT_ORDER_MAX,
        `Urutan maksimal ${SOCIAL_LINK_LIMITS.SORT_ORDER_MAX}.`,
      )
      .optional(),
    isEnabled: z.boolean().optional(),
  })
  .refine(
    (payload) =>
      payload.title !== undefined ||
      payload.subtitle !== undefined ||
      payload.url !== undefined ||
      payload.sortOrder !== undefined ||
      payload.isEnabled !== undefined,
    { message: 'Minimal satu field perlu diperbarui.' },
  );

export type CreateSocialLinkInput = z.infer<typeof createSocialLinkSchema>;
export type UpdateSocialLinkInput = z.infer<typeof updateSocialLinkSchema>;
