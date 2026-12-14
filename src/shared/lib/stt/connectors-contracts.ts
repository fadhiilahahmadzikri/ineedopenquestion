import { z } from 'zod';
import { GROQ_STT_CONNECTOR_CONFIG, STT_CONNECTOR_PROVIDERS } from '@/shared/config';

export const createSttConnectorSchema = z.strictObject({
  provider: z.enum(STT_CONNECTOR_PROVIDERS).default(GROQ_STT_CONNECTOR_CONFIG.PROVIDER_ID),
  name: z
    .string()
    .trim()
    .min(1, 'Nama koneksi wajib diisi.')
    .max(
      GROQ_STT_CONNECTOR_CONFIG.NAME_MAX,
      `Nama koneksi maksimal ${GROQ_STT_CONNECTOR_CONFIG.NAME_MAX} karakter.`,
    ),
  apiKey: z
    .string()
    .trim()
    .min(
      GROQ_STT_CONNECTOR_CONFIG.API_KEY_MIN,
      `API key minimal ${GROQ_STT_CONNECTOR_CONFIG.API_KEY_MIN} karakter.`,
    )
    .max(
      GROQ_STT_CONNECTOR_CONFIG.API_KEY_MAX,
      `API key maksimal ${GROQ_STT_CONNECTOR_CONFIG.API_KEY_MAX} karakter.`,
    )
    .refine((val) => !/\s/.test(val), 'API key tidak boleh mengandung spasi.'),
  isEnabled: z.boolean().optional(),
});

export const updateSttConnectorSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1, 'Nama koneksi wajib diisi.')
      .max(GROQ_STT_CONNECTOR_CONFIG.NAME_MAX)
      .optional(),
    apiKey: z
      .string()
      .trim()
      .min(GROQ_STT_CONNECTOR_CONFIG.API_KEY_MIN)
      .max(GROQ_STT_CONNECTOR_CONFIG.API_KEY_MAX)
      .refine((val) => !/\s/.test(val), 'API key tidak boleh mengandung spasi.')
      .optional(),
    isEnabled: z.boolean().optional(),
    priority: z.number().int().min(0).max(1000).optional(),
    resetHealth: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, 'Minimal satu perubahan harus dikirim.');

export const updateTenantSttSettingsSchema = z.strictObject({
  roundRobinEnabled: z.boolean(),
});

export type CreateSttConnectorInput = z.infer<typeof createSttConnectorSchema>;
export type UpdateSttConnectorInput = z.infer<typeof updateSttConnectorSchema>;
export type UpdateTenantSttSettingsInput = z.infer<typeof updateTenantSttSettingsSchema>;
