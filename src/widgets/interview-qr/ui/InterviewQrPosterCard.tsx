'use client';

import { useMemo, useRef, useState, type ReactNode } from 'react';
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
  variant?: 'page' | 'preview';
  compact?: boolean;
  showDownloadButton?: boolean;
  footerSlot?: ReactNode;
  className?: string;
}

/**
 * Renders the respondent-matching consent QR poster (`variant="page"` full-bleed viewport
 * matching `RespondentLayout`, or `variant="preview"` compact phone preview for QR Studio)
 * with unobstructed top mascot stage, plain centered title typography, transparent QR, and CTA.
 */
export function InterviewQrPosterCard({
  interviewTitle,
  slug,
  qrConfig = DEFAULT_QR_STUDIO_CONFIG,
  dashboardDitherConfig: explicitDitherConfig,
  targetUrl: explicitTargetUrl,
  variant = 'page',
  compact = false,
  showDownloadButton = true,
  footerSlot,
  className,
}: InterviewQrPosterCardProps) {
  const { config: contextDitherConfig } = useDashboardDitherConfig();
  const baseDitherConfig = explicitDitherConfig ?? contextDitherConfig;
  const [downloading, setDownloading] = useState(false);
  const mascotAnchorRef = useRef<HTMLDivElement | null>(null);
  const isPage = variant === 'page';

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

  const backdropNodes = (
    <>
      {qrConfig.backgroundType === 'flame_fluid' ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-end overflow-hidden bg-[#060911]"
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
          className="pointer-events-none absolute inset-0 z-0 bg-[#060911]"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#060911]/55 via-transparent to-[#060911]/45"
      />
    </>
  );

  const mascotStage = qrConfig.showMascot ? (
    <div
      className={cn(
        'relative flex w-full shrink-0 items-center justify-center overflow-hidden',
        isPage ? 'h-36 sm:h-40' : compact ? 'h-24' : 'h-28',
      )}
    >
      <div
        ref={mascotAnchorRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none flex w-full max-w-xs items-center justify-center',
          isPage ? 'h-24 sm:h-28' : 'h-20',
        )}
      />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <RetroGhostMascot
          positioning="container"
          confinement="strip"
          anchorRef={mascotAnchorRef}
          wanderEnabled
          enableBubble={false}
          soundEnabled={false}
          fogColorHex={QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX}
          size={
            isPage
              ? { mobile: 86, desktop: 98 }
              : compact
                ? { mobile: 68, desktop: 74 }
                : { mobile: 76, desktop: 84 }
          }
          className={cn(
            'items-center pb-0',
            isPage ? 'h-36 sm:h-40' : compact ? 'h-24' : 'h-28',
          )}
        />
      </div>
    </div>
  ) : null;

  const contentBody = (
    <div
      className={cn(
        'relative z-10 flex w-full flex-col items-center text-white',
        isPage ? 'flex-1 justify-between gap-6 py-2 sm:py-4' : 'gap-4',
      )}
    >
      <div className={cn('flex w-full flex-col items-center', isPage ? 'gap-3 pt-1' : 'gap-2.5')}>
        {mascotStage}

        {qrConfig.showTitle ? (
          isPage ? (
            <h1 className="px-2 text-center font-heading text-2xl leading-tight font-semibold tracking-tight text-balance text-white drop-shadow-[0_2px_14px_rgba(6,9,17,0.75)] sm:text-[1.75rem]">
              {interviewTitle}
            </h1>
          ) : (
            <p
              className={cn(
                'px-2 text-center font-heading font-semibold tracking-tight text-balance text-white drop-shadow-[0_2px_14px_rgba(6,9,17,0.75)]',
                compact
                  ? 'line-clamp-2 text-sm leading-snug'
                  : 'line-clamp-2 text-base leading-snug sm:text-lg',
              )}
            >
              {interviewTitle}
            </p>
          )
        ) : null}
      </div>

      <div
        className={cn(
          'flex w-full items-center justify-center bg-transparent py-1',
          isPage
            ? 'max-w-[290px] sm:max-w-[330px]'
            : compact
              ? 'max-w-[216px]'
              : 'max-w-[260px]',
        )}
      >
        <StyledQrCode
          value={resolvedUrl}
          config={qrConfig}
          className="w-full drop-shadow-[0_8px_28px_rgba(6,9,17,0.7)]"
        />
      </div>

      <div className="flex w-full flex-col items-center gap-2.5">
        {showDownloadButton ? (
          <Button
            type="button"
            size="lg"
            disabled={downloading}
            onClick={() => void handleDownload()}
            className={cn(
              'min-h-11 w-full rounded-xl bg-white font-semibold text-[#060911] shadow-lg hover:bg-slate-100',
              isPage ? 'max-w-[330px]' : '',
            )}
          >
            {downloading ? (
              <Spinner className="size-4 text-[#060911]" />
            ) : (
              <DownloadIcon data-icon="inline-start" className="size-4" aria-hidden="true" />
            )}
            Download QR
          </Button>
        ) : null}
        {footerSlot}
      </div>
    </div>
  );

  if (isPage) {
    return (
      <div
        data-slot="interview-qr-poster"
        data-qr-backdrop={qrConfig.backgroundType}
        data-qr-variant="page"
        className={cn('relative flex w-full flex-1 flex-col items-center', className)}
      >
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060911]">
          {backdropNodes}
        </div>
        {contentBody}
      </div>
    );
  }

  return (
    <div
      data-slot="interview-qr-poster"
      data-qr-backdrop={qrConfig.backgroundType}
      data-qr-variant="preview"
      className={cn(
        'relative flex w-full flex-col overflow-hidden rounded-[26px] border border-white/14 bg-[#060911] text-white shadow-[0_24px_60px_rgba(2,6,23,0.75)]',
        compact ? 'gap-3 p-4' : 'gap-4 p-5 sm:p-6',
        className,
      )}
    >
      {backdropNodes}
      {contentBody}
    </div>
  );
}
