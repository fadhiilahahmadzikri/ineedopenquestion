import type { DashboardDitherConfig, QrStudioConfig } from '@/shared/config';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

/**
 * Resolves the effective OKLCH dither settings used behind a transparent QR poster,
 * inheriting either the dashboard-wide background or custom QR Studio overrides.
 */
export function resolveEffectiveQrDitherConfig(
  qrConfig: QrStudioConfig,
  dashboardDitherConfig: DashboardDitherConfig,
): DashboardDitherConfig {
  if (qrConfig.ditherSource === 'dashboard') {
    return {
      ...dashboardDitherConfig,
      enabled: true,
    };
  }

  return {
    ...dashboardDitherConfig,
    enabled: true,
    textureId: qrConfig.ditherTextureId,
    paletteId: qrConfig.ditherPaletteId,
    customColor: { ...qrConfig.ditherCustomColor },
    colorSource: qrConfig.ditherUseCustomColor ? 'custom' : 'preset',
    opacity: qrConfig.ditherOpacity,
    animated: qrConfig.ditherAnimated,
  };
}

/**
 * Builds the canonical shareable URL for the interview consent entry page.
 */
export function buildInterviewQrTargetUrl(slug: string, explicitOrigin?: string): string {
  const path = PAGE_ROUTES.INTERVIEW_LANDING(slug);
  if (explicitOrigin) {
    return `${explicitOrigin.replace(/\/$/, '')}${path}`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${path}`;
  }
  return `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${path}`;
}
