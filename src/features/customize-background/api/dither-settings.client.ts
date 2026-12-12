import { z } from 'zod';
import {
  ditherConfigRecordSchema,
  normalizeStoredDitherConfig,
} from '@/entities/studio-appearance';
import { fetchJson } from '@/shared/api';
import { API_ROUTES, type DashboardDitherConfig } from '@/shared/config';

const ditherSettingsResponseSchema = z.object({
  config: ditherConfigRecordSchema,
  updatedAt: z.string().nullable(),
});

export interface DitherSettingsSnapshot {
  config: DashboardDitherConfig;
  updatedAt: string | null;
}

export async function fetchDitherConfigClient(): Promise<DitherSettingsSnapshot> {
  const res = await fetchJson(API_ROUTES.ADMIN_SETTINGS_DITHER, ditherSettingsResponseSchema, {
    method: 'GET',
  });
  return {
    config: normalizeStoredDitherConfig(res.config),
    updatedAt: res.updatedAt,
  };
}

export async function saveDitherConfigClient(
  config: DashboardDitherConfig,
): Promise<DitherSettingsSnapshot> {
  const res = await fetchJson(API_ROUTES.ADMIN_SETTINGS_DITHER, ditherSettingsResponseSchema, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config }),
  });
  return {
    config: normalizeStoredDitherConfig(res.config),
    updatedAt: res.updatedAt,
  };
}
