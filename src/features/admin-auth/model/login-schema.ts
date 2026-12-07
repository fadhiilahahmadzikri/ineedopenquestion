import { z } from 'zod';
import { createZodValidationPipeline } from '@/shared/model';

export const ADMIN_LOGIN_LIMITS = {
  EMAIL_MAX: 254,
  PASSWORD_MIN: 1,
  PASSWORD_MAX: 256,
} as const;

export const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Alamat email wajib diisi.')
    .max(ADMIN_LOGIN_LIMITS.EMAIL_MAX, `Email maksimal ${ADMIN_LOGIN_LIMITS.EMAIL_MAX} karakter.`)
    .email('Format alamat email tidak valid.'),
  password: z
    .string()
    .min(ADMIN_LOGIN_LIMITS.PASSWORD_MIN, 'Kata sandi wajib diisi.')
    .max(
      ADMIN_LOGIN_LIMITS.PASSWORD_MAX,
      `Kata sandi maksimal ${ADMIN_LOGIN_LIMITS.PASSWORD_MAX} karakter.`,
    ),
});

export const adminLoginPipeline = createZodValidationPipeline(adminLoginSchema);
