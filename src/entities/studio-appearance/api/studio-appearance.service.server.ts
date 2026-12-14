import { revalidatePath } from 'next/cache';
import { cache } from 'react';
import {
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  DEFAULT_MASCOT_CONFIG,
  DEFAULT_QR_STUDIO_CONFIG,
  type DashboardDitherConfig,
  type MascotStudioConfig,
  type QrStudioConfig,
} from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import { normalizeStoredDitherConfig } from '../model/dither-config-codec';
import { sanitizeMascotConfig } from '../model/mascot-config-codec';
import { sanitizeQrConfig } from '../model/qr-config-codec';
import {
  getStudioAppearanceRow,
  upsertStudioDitherConfigRow,
  upsertStudioMascotConfigRow,
  upsertStudioQrConfigRow,
} from './studio-appearance.repo.server';

function revalidateAppearanceRoutes(): void {
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Revalidation store is absent outside Next.js server request context (e.g., tests)
  }
}

export const getResolvedMascotConfigServer = cache(async (): Promise<MascotStudioConfig> => {
  try {
    const row = await getStudioAppearanceRow();
    return sanitizeMascotConfig(row?.mascotConfig);
  } catch (cause) {
    serverLogger.warn('Failed to load studio mascot config from database; using default', {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return { ...DEFAULT_MASCOT_CONFIG, palette: [...DEFAULT_MASCOT_CONFIG.palette] };
  }
});

export const getResolvedDitherConfigServer = cache(async (): Promise<DashboardDitherConfig> => {
  try {
    const row = await getStudioAppearanceRow();
    return normalizeStoredDitherConfig(row?.ditherConfig);
  } catch (cause) {
    serverLogger.warn('Failed to load studio dither config from database; using default', {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return {
      ...DEFAULT_DASHBOARD_DITHER_CONFIG,
      customColor: { ...DEFAULT_DASHBOARD_DITHER_CONFIG.customColor },
    };
  }
});

export const getResolvedQrConfigServer = cache(async (): Promise<QrStudioConfig> => {
  try {
    const row = await getStudioAppearanceRow();
    return sanitizeQrConfig(row?.qrConfig);
  } catch (cause) {
    serverLogger.warn('Failed to load studio QR config from database; using default', {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return {
      ...DEFAULT_QR_STUDIO_CONFIG,
      ditherCustomColor: { ...DEFAULT_QR_STUDIO_CONFIG.ditherCustomColor },
    };
  }
});

export async function getMascotSettingsForAdminUseCase(): Promise<
  Result<{ config: MascotStudioConfig; updatedAt: string | null }, AppError>
> {
  try {
    const row = await getStudioAppearanceRow();
    return ok({
      config: sanitizeMascotConfig(row?.mascotConfig),
      updatedAt: row ? row.updatedAt.toISOString() : null,
    });
  } catch (cause) {
    serverLogger.error('Admin fetch mascot config failed', {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return err(
      appError(ERROR_CODES.INTERNAL_ERROR, 'Gagal memuat konfigurasi maskot dari database.', 500),
    );
  }
}

export async function updateMascotConfigUseCase(input: {
  actorClerkUserId: string;
  config: unknown;
}): Promise<Result<{ config: MascotStudioConfig; updatedAt: string }, AppError>> {
  const sanitized = sanitizeMascotConfig(input.config);
  try {
    const saved = await upsertStudioMascotConfigRow({
      mascotConfig: sanitized as unknown as Record<string, unknown>,
      updatedByClerkUserId: input.actorClerkUserId,
    });
    revalidateAppearanceRoutes();
    serverLogger.info('Admin updated studio mascot configuration', {
      actorClerkUserId: input.actorClerkUserId,
      emotion: sanitized.emotion,
      eyeStyle: sanitized.eyeStyle,
      pose: sanitized.pose,
    });
    return ok({
      config: sanitizeMascotConfig(saved.mascotConfig),
      updatedAt: saved.updatedAt.toISOString(),
    });
  } catch (cause) {
    serverLogger.error('Failed to persist studio mascot configuration', {
      actorClerkUserId: input.actorClerkUserId,
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return err(
      appError(ERROR_CODES.INTERNAL_ERROR, 'Gagal menyimpan konfigurasi maskot ke database.', 500),
    );
  }
}

export async function getDitherSettingsForAdminUseCase(): Promise<
  Result<{ config: DashboardDitherConfig; updatedAt: string | null }, AppError>
> {
  try {
    const row = await getStudioAppearanceRow();
    return ok({
      config: normalizeStoredDitherConfig(row?.ditherConfig),
      updatedAt: row ? row.updatedAt.toISOString() : null,
    });
  } catch (cause) {
    serverLogger.error('Admin fetch dither config failed', {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        'Gagal memuat konfigurasi background dither dari database.',
        500,
      ),
    );
  }
}

export async function updateDitherConfigUseCase(input: {
  actorClerkUserId: string;
  config: unknown;
}): Promise<Result<{ config: DashboardDitherConfig; updatedAt: string }, AppError>> {
  const sanitized = normalizeStoredDitherConfig(input.config);
  try {
    const saved = await upsertStudioDitherConfigRow({
      ditherConfig: sanitized as unknown as Record<string, unknown>,
      updatedByClerkUserId: input.actorClerkUserId,
    });
    revalidateAppearanceRoutes();
    serverLogger.info('Admin updated studio dither configuration', {
      actorClerkUserId: input.actorClerkUserId,
      textureId: sanitized.textureId,
      enabled: sanitized.enabled,
    });
    return ok({
      config: normalizeStoredDitherConfig(saved.ditherConfig),
      updatedAt: saved.updatedAt.toISOString(),
    });
  } catch (cause) {
    serverLogger.error('Failed to persist studio dither configuration', {
      actorClerkUserId: input.actorClerkUserId,
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        'Gagal menyimpan konfigurasi background dither ke database.',
        500,
      ),
    );
  }
}

export async function getQrSettingsForAdminUseCase(): Promise<
  Result<{ config: QrStudioConfig; updatedAt: string | null }, AppError>
> {
  try {
    const row = await getStudioAppearanceRow();
    return ok({
      config: sanitizeQrConfig(row?.qrConfig),
      updatedAt: row ? row.updatedAt.toISOString() : null,
    });
  } catch (cause) {
    serverLogger.error('Admin fetch QR config failed', {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        'Gagal memuat konfigurasi QR studio dari database.',
        500,
      ),
    );
  }
}

export async function updateQrConfigUseCase(input: {
  actorClerkUserId: string;
  config: unknown;
}): Promise<Result<{ config: QrStudioConfig; updatedAt: string }, AppError>> {
  const sanitized = sanitizeQrConfig(input.config);
  try {
    const saved = await upsertStudioQrConfigRow({
      qrConfig: sanitized as unknown as Record<string, unknown>,
      updatedByClerkUserId: input.actorClerkUserId,
    });
    revalidateAppearanceRoutes();
    serverLogger.info('Admin updated studio QR configuration', {
      actorClerkUserId: input.actorClerkUserId,
      backgroundType: sanitized.backgroundType,
      dotStyle: sanitized.dotStyle,
      logoMode: sanitized.logoMode,
    });
    return ok({
      config: sanitizeQrConfig(saved.qrConfig),
      updatedAt: saved.updatedAt.toISOString(),
    });
  } catch (cause) {
    serverLogger.error('Failed to persist studio QR configuration', {
      actorClerkUserId: input.actorClerkUserId,
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        'Gagal menyimpan konfigurasi QR studio ke database.',
        500,
      ),
    );
  }
}
