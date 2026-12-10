'use client';

import { CameraIcon, InfoIcon, RefreshCwIcon, VideoOffIcon } from 'lucide-react';
import {
  SELFIE_ASPECT_PRESETS,
  computeSelfieAspectMetrics,
  type SelfieAspectRatio,
} from '@/entities/interview';
import type { CameraBlockedReason } from '@/shared/lib/voice';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { ScrubField } from '@/shared/ui/scrub-field';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  STUDIO_FRAME_MAX_HEIGHT,
  useSelfieFrameStudio,
  type FrameAnchorEdge,
} from '../model/use-selfie-frame-studio';

interface SelfieFrameRatioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aspectRatio: SelfieAspectRatio;
  customWidth: number;
  customHeight: number;
  onChange: (patch: {
    selfieAspectRatio?: SelfieAspectRatio;
    selfieCustomWidth?: number;
    selfieCustomHeight?: number;
  }) => void;
}

const BLOCKED_HINTS: Record<CameraBlockedReason, string> = {
  denied: 'Izin kamera ditolak browser. Aktifkan izin lalu coba lagi.',
  no_device: 'Perangkat kamera tidak ditemukan pada perangkat ini.',
  busy: 'Kamera sedang digunakan oleh aplikasi lain.',
  insecure_or_unsupported: 'Pratinjau kamera membutuhkan konteks HTTPS atau perangkat kamera aktif.',
};

const EDGE_KNOB_CONFIG: ReadonlyArray<{
  edge: FrameAnchorEdge;
  label: string;
  className: string;
}> = [
  {
    edge: 'top',
    label: 'Sesuaikan tinggi bingkai dari tepi atas',
    className:
      'top-0 left-1/2 h-2.5 w-8 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize',
  },
  {
    edge: 'right',
    label: 'Sesuaikan lebar bingkai dari tepi kanan',
    className:
      'top-1/2 right-0 h-8 w-2.5 translate-x-1/2 -translate-y-1/2 cursor-ew-resize',
  },
  {
    edge: 'bottom',
    label: 'Sesuaikan tinggi bingkai dari tepi bawah',
    className:
      'bottom-0 left-1/2 h-2.5 w-8 -translate-x-1/2 translate-y-1/2 cursor-ns-resize',
  },
  {
    edge: 'left',
    label: 'Sesuaikan lebar bingkai dari tepi kiri',
    className:
      'top-1/2 left-0 h-8 w-2.5 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize',
  },
];

function PresetFrameGlyph({ value }: { value: SelfieAspectRatio }) {
  switch (value) {
    case '1:1':
      return <span aria-hidden="true" className="block size-3.5 rounded-[3px] border-[1.5px] border-current" />;
    case '4:3':
      return <span aria-hidden="true" className="block h-3 w-4 rounded-[3px] border-[1.5px] border-current" />;
    case '16:9':
      return <span aria-hidden="true" className="block h-2.5 w-[18px] rounded-[3px] border-[1.5px] border-current" />;
    case 'custom':
      return (
        <span
          aria-hidden="true"
          className="block size-3.5 rounded-[3px] border-[1.5px] border-dashed border-current"
        />
      );
  }
}

/**
 * Interactive camera aspect-ratio studio modal with live masked webcam preview,
 * four edge anchor knobs synced via `useSelfieFrameStudio`, preset frame shelters,
 * and `ScrubField` custom ratio controls.
 */
export function SelfieFrameRatioDialog({
  open,
  onOpenChange,
  aspectRatio,
  customWidth,
  customHeight,
  onChange,
}: SelfieFrameRatioDialogProps) {
  const metrics = computeSelfieAspectMetrics(aspectRatio, customWidth, customHeight);
  const {
    studioStageRef,
    videoRef,
    cameraStage,
    blockedReason,
    draggingEdge,
    handleRetryCamera,
    resetCameraState,
    getAnchorKnobProps,
  } = useSelfieFrameStudio({
    open,
    ratioValue: metrics.ratioValue,
    customWidth,
    customHeight,
    onChange,
  });

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetCameraState();
    }
    onOpenChange(nextOpen);
  }

  return (
    <TooltipProvider>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent flush className="sm:max-w-3xl">
          <DialogHeader className="border-b border-border/60 px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
            <div className="flex items-center gap-1.5">
              <DialogTitle className="text-base">Rasio Bingkai Kamera</DialogTitle>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      aria-label="Info area potongan bingkai selfie"
                      className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  }
                >
                  <InfoIcon className="size-3.5" aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs leading-snug">
                  Area di dalam garis terang adalah potongan foto yang tersimpan saat narasumber
                  mengambil selfie. Geser 4 knob di tepi bingkai untuk menyesuaikan rasio.
                </TooltipContent>
              </Tooltip>
            </div>
            <DialogDescription className="sr-only">
              Atur proporsi bingkai foto selfie melalui preset bingkai, knob studio, atau rasio
              kustom.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-[1.15fr_0.85fr] md:items-start">
            <div
              ref={studioStageRef}
              className="relative flex h-72 w-full items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-[oklch(0.11_0.012_260)] p-4 select-none"
            >
              <div
                data-slot="selfie-ratio-mask-preview"
                style={{
                  aspectRatio: String(metrics.ratioValue),
                  width: `min(100%, calc(${STUDIO_FRAME_MAX_HEIGHT}px * ${metrics.ratioValue}))`,
                  maxHeight: `${STUDIO_FRAME_MAX_HEIGHT}px`,
                }}
                className={cn(
                  'relative flex items-center justify-center rounded-xl border border-white/45 bg-zinc-950/90',
                  draggingEdge === null && 'transition-[aspect-ratio,width] duration-200',
                )}
              >
                <div className="relative flex size-full items-center justify-center overflow-hidden rounded-[11px]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    aria-label="Pratinjau kamera bingkai selfie"
                    className={cn(
                      'h-full w-full -scale-x-100 object-cover',
                      cameraStage === 'live' ? 'block' : 'hidden',
                    )}
                  />

                  {cameraStage === 'starting' ? (
                    <div className="flex flex-col items-center gap-2 px-4 text-center text-zinc-300">
                      <Spinner className="size-5 text-white/80" />
                      <span className="text-[11px] leading-snug">Meminta izin kamera...</span>
                    </div>
                  ) : null}

                  {cameraStage === 'blocked' ? (
                    <div className="flex flex-col items-center gap-2.5 px-4 text-center">
                      <div className="flex size-9 items-center justify-center rounded-full bg-white/10 text-zinc-200">
                        <VideoOffIcon className="size-4" aria-hidden="true" />
                      </div>
                      <p className="max-w-[200px] text-[11px] leading-snug text-zinc-300">
                        {BLOCKED_HINTS[blockedReason]}
                      </p>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={handleRetryCamera}
                        className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                      >
                        <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                        Aktifkan Kamera
                      </Button>
                    </div>
                  ) : null}

                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white/90 backdrop-blur-xs"
                  >
                    <CameraIcon className="size-3" aria-hidden="true" />
                    {metrics.label}
                  </span>
                </div>

                {EDGE_KNOB_CONFIG.map(({ edge, label, className }) => {
                  const isActive = draggingEdge === edge;
                  const knobProps = getAnchorKnobProps(edge);
                  return (
                    <button
                      key={edge}
                      type="button"
                      aria-label={label}
                      data-edge-knob={edge}
                      {...knobProps}
                      className={cn(
                        'absolute z-10 rounded-full border border-white/75 bg-zinc-900/90 shadow-sm transition-transform touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                        isActive ? 'scale-110 bg-white border-primary' : 'hover:scale-105 hover:bg-white/95',
                        className,
                      )}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-foreground">Preset Bingkai</p>
                <div
                  className="grid grid-cols-2 gap-2"
                  role="radiogroup"
                  aria-label="Rasio Bingkai Kamera"
                >
                  {SELFIE_ASPECT_PRESETS.map((preset) => {
                    const selected = aspectRatio === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChange({ selfieAspectRatio: preset.value })}
                        className={cn(
                          'flex items-center gap-2.5 rounded-[0.375rem] px-2.5 py-2 text-left ring-1 transition-[box-shadow,background-image,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          selected
                            ? '[background-image:var(--btn-primary-bg)] text-primary-foreground ring-primary/60 shadow-[var(--shadow-clerk-btn-primary)]'
                            : '[background-image:var(--btn-outline-bg)] text-foreground ring-border/75 shadow-[var(--shadow-clerk-btn-secondary)] hover:[background-image:var(--btn-outline-bg-hover)]',
                        )}
                      >
                        <SkeuomorphicShelter
                          size="sm"
                          tone={selected ? 'sky' : 'neutral'}
                          className="shrink-0"
                        >
                          <PresetFrameGlyph value={preset.value} />
                        </SkeuomorphicShelter>
                        <span className="truncate text-xs font-medium">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-border/60 bg-surface-tray p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-foreground">Rasio Kustom</p>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {customWidth}:{customHeight}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <ScrubField
                    id="builder-selfie-width"
                    label="Lebar"
                    value={customWidth}
                    defaultValue={4}
                    min={1}
                    max={100}
                    step={1}
                    coarseMultiplier={5}
                    fineMultiplier={1}
                    sensitivity={3}
                    onChange={(next) =>
                      onChange({
                        selfieAspectRatio: 'custom',
                        selfieCustomWidth: next,
                      })
                    }
                    className="w-full"
                  />
                  <ScrubField
                    id="builder-selfie-height"
                    label="Tinggi"
                    value={customHeight}
                    defaultValue={3}
                    min={1}
                    max={100}
                    step={1}
                    coarseMultiplier={5}
                    fineMultiplier={1}
                    sensitivity={3}
                    onChange={(next) =>
                      onChange({
                        selfieAspectRatio: 'custom',
                        selfieCustomHeight: next,
                      })
                    }
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => handleDialogOpenChange(false)}>
              Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
