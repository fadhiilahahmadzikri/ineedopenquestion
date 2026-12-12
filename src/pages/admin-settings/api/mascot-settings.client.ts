import { z } from 'zod';
import { mascotConfigRecordSchema, sanitizeMascotConfig } from '@/entities/studio-appearance';
import { fetchJson } from '@/shared/api';
import { API_ROUTES, type MascotStudioConfig } from '@/shared/config';

const mascotSettingsResponseSchema = z.object({
  config: mascotConfigRecordSchema,
  updatedAt: z.string().nullable(),
});

export interface MascotSettingsSnapshot {
  config: MascotStudioConfig;
  updatedAt: string | null;
}

export async function fetchMascotConfigClient(): Promise<MascotSettingsSnapshot> {
  const res = await fetchJson(API_ROUTES.ADMIN_SETTINGS_MASCOT, mascotSettingsResponseSchema, {
    method: 'GET',
  });
  return {
    config: sanitizeMascotConfig(res.config),
    updatedAt: res.updatedAt,
  };
}

export async function saveMascotConfigClient(
  config: MascotStudioConfig,
): Promise<MascotSettingsSnapshot> {
  const res = await fetchJson(API_ROUTES.ADMIN_SETTINGS_MASCOT, mascotSettingsResponseSchema, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config }),
  });
  return {
    config: sanitizeMascotConfig(res.config),
    updatedAt: res.updatedAt,
  };
}
