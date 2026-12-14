import { z } from 'zod';
import { qrConfigRecordSchema, sanitizeQrConfig } from '@/entities/studio-appearance';
import { fetchJson } from '@/shared/api';
import { API_ROUTES, type QrStudioConfig } from '@/shared/config';

const qrSettingsResponseSchema = z.object({
  config: qrConfigRecordSchema,
  updatedAt: z.string().nullable(),
});

export interface QrSettingsSnapshot {
  config: QrStudioConfig;
  updatedAt: string | null;
}

export async function fetchQrConfigClient(): Promise<QrSettingsSnapshot> {
  const res = await fetchJson(API_ROUTES.ADMIN_SETTINGS_QR, qrSettingsResponseSchema, {
    method: 'GET',
  });
  return {
    config: sanitizeQrConfig(res.config),
    updatedAt: res.updatedAt,
  };
}

export async function saveQrConfigClient(config: QrStudioConfig): Promise<QrSettingsSnapshot> {
  const res = await fetchJson(API_ROUTES.ADMIN_SETTINGS_QR, qrSettingsResponseSchema, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config }),
  });
  return {
    config: sanitizeQrConfig(res.config),
    updatedAt: res.updatedAt,
  };
}
