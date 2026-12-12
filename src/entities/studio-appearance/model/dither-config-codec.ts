import { z } from 'zod';
import {
  sanitizeDashboardDitherConfig,
  type DashboardDitherConfig,
} from '@/shared/config';

export const ditherConfigRecordSchema = z.record(z.string(), z.unknown());

export function normalizeStoredDitherConfig(raw: unknown): DashboardDitherConfig {
  return sanitizeDashboardDitherConfig(raw);
}
