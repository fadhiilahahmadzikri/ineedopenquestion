'use client';

import { useMemo, useState } from 'react';
import { DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DitherBackground, useDashboardDitherConfig } from '@/features/customize-background';
import {
  DEFAULT_QR_STUDIO_CONFIG,
  QR_STUDIO_LIMITS,
  type DashboardDitherConfig,
  type QrStudioConfig,
} from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { FluidAmbientWave } from '@/shared/ui/fluid-ambient-wave';
import { RetroGhostMascot } from '@/shared/ui/retro-ghost';
import { Spinner } from '@/shared/ui/spinner';
import { StyledQrCode } from '@/shared/ui/styled-qr';
import { exportInterviewQrPng } from '../lib/export-interview-qr-png';
import {
  buildInterviewQrTargetUrl,
  resolveEffectiveQrDitherConfig,
} from '../lib/resolve-qr-backdrop';

export interface InterviewQrPosterCardProps {
  interviewTitle: string;
  slug: string;
  qrConfig?: QrStudioConfig;
  dashboardDitherConfig?: DashboardDitherConfig;
  targetUrl?: string;
  compact?: boolean;
  showDownloadButton?: boolean;
  className?: string;
}

/**
 * Portrait QR poster matching the mascot -> title -> giant transparent QR -> Download QR
 * silhouette over either volumetric Flame Fluid or programmable OKLCH Dithering.
 */
export function InterviewQrPosterCard({
  interviewTitle,
  slug,
  qrConfig = DEFAULT_QR_STUDIO_CONFIG,
  dashboardDitherConfig: explicitDitherConfig,
  targetUrl: explicitTargetUrl,
  compact = false,
  showDownloadButton = true,
  className,
}: InterviewQrPosterCardProps) {
  const { config: contextDitherConfig } = useDashboardDitherConfig();
  const baseDitherConfig = explicitDitherConfig ?? contextDitherConfig;
  const [downloading, setDownloading] = useState(false);

  const effectiveDither = useMemo(
    () => resolveEffectiveQrDitherConfig(qrConfig, baseDitherConfig),
    [qrConfig, baseDitherConfig],
  );

  const resolvedUrl = useMemo(
    () => explicitTargetUrl ?? buildInterviewQrTargetUrl(slug),
    [explicitTargetUrl, slug],
  );

  async function handleDownload() {
    setDownloading(true);
    try {
      const ok = await exportInterviewQrPng({
        url: resolvedUrl,
        interviewTitle,
        slug,
        qrConfig,
        dashboardDitherConfig: baseDitherConfig,
      });
      if (ok) {
        toast.success('Poster QR berhasil diunduh.');
      } else {
        toast.error('Gagal merender gambar QR. Coba ulangi.');
      }
    } catch {
      toast.error('Gagal mengunduh gambar QR.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      data-slot="interview-qr-poster"
      data-qr-backdrop={qrConfig.backgroundType}
      className={cn(
        'relative flex w-full flex-col overflow-hidden rounded-[26px] border border-white/14 bg-[#060911] text-white shadow-[0_24px_60px_rgba(2,6,23,0.75)]',
        compact ? 'gap-3 p-4' : 'gap-4 p-5 sm:p-6',
        className,
      )}
    >
      {qrConfig.backgroundType === 'flame_fluid' ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-end overflow-hidden"
        >
          <FluidAmbientWave
            mode="contained"
            curveMode={qrConfig.fluidCurveMode}
            smokeIntensity={qrConfig.fluidSmokeIntensity}
            className="h-[88%]"
          />
        </div>
      ) : (
        <DitherBackground
          config={effectiveDither}
          mode="dark"
          transparentBackground={false}
          className="pointer-events-none absolute inset-0 z-0"
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#060911]/55 via-transparent to-[#060911]/45"
      />

      <div className="relative z-10 flex flex-col items-center gap-3.5">
        {qrConfig.showMascot ? (
          <div
            className={cn(
              'relative w-full overflow-visible',
              compact ? 'h-16' : 'h-20 sm:h-24',
            )}
          >
            <RetroGhostMascot
              positioning="container"
              confinement="strip"
              wanderEnabled
              enableBubble={false}
              soundEnabled={false}
              fogColorHex={QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX}
              size={compact ? { mobile: 82, desktop: 92 } : { mobile: 98, desktop: 112 }}
            />
          </div>
        ) : null}

        {qrConfig.showTitle ? (
          <div className="w-full rounded-2xl border border-white/15 bg-[#0A101E]/70 px-4 py-2.5 text-center shadow-[0_10px_28px_rgba(6,9,17,0.45)] backdrop-blur-md">
            <p
              className={cn(
                'line-clamp-2 font-heading font-semibold leading-snug text-white',
                compact ? 'text-sm' : 'text-base sm:text-lg',
              )}
            >
              {interviewTitle}
            </p>
          </div>
        ) : null}

        <div
          className={cn(
            'flex w-full items-center justify-center bg-transparent py-1',
            compact ? 'max-w-[230px]' : 'max-w-[300px] sm:max-w-[320px]',
          )}
        >
          <StyledQrCode
            value={resolvedUrl}
            config={qrConfig}
            className="w-full drop-shadow-[0_6px_22px_rgba(6,9,17,0.65)]"
          />
        </div>

        {showDownloadButton ? (
          <Button
            type="button"
            size="lg"
            disabled={downloading}
            onClick={() => void handleDownload()}
            className="min-h-11 w-full rounded-xl bg-white font-semibold text-[#060911] shadow-lg hover:bg-slate-100"
          >
            {downloading ? (
              <Spinner className="size-4 text-[#060911]" />
            ) : (
              <DownloadIcon data-icon="inline-start" className="size-4" aria-hidden="true" />
            )}
            Download QR
          </Button>
        ) : null}
      </div>
    </div>
  );
}
