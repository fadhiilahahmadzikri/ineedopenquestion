'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraIcon, RefreshCwIcon, VideoOffIcon } from 'lucide-react';
import {
  SELFIE_ASPECT_PRESETS,
  computeSelfieAspectMetrics,
  type SelfieAspectRatio,
} from '@/entities/interview';
import {
  classifyCameraError,
  requestCameraStream,
  type CameraBlockedReason,
} from '@/shared/lib/voice';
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
import { Spinner } from '@/shared/ui/spinner';

type PreviewCameraStage = 'starting' | 'live' | 'blocked';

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

/**
 * Interactive camera aspect-ratio configuration modal with live masked webcam preview
 * on the left and preset grid + manual `ScrubField` ratio controls on the right.
 */
export function SelfieFrameRatioDialog({
  open,
  onOpenChange,
  aspectRatio,
  customWidth,
  customHeight,
  onChange,
}: SelfieFrameRatioDialogProps) {
  const [cameraStage, setCameraStage] = useState<PreviewCameraStage>('starting');
  const [blockedReason, setBlockedReason] = useState<CameraBlockedReason>('denied');
  const [retrySeq, setRetrySeq] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestGenRef = useRef(0);

  const stopCameraTracks = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      requestGenRef.current += 1;
      stopCameraTracks();
      return;
    }

    const gen = requestGenRef.current + 1;
    requestGenRef.current = gen;

    void requestCameraStream('user')
      .then((stream) => {
        if (requestGenRef.current !== gen) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        stopCameraTracks();
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void Promise.resolve(videoRef.current.play()).catch(() => {});
        }
        setCameraStage('live');
      })
      .catch((err) => {
        if (requestGenRef.current !== gen) return;
        setBlockedReason(classifyCameraError(err));
        setCameraStage('blocked');
      });

    return () => {
      requestGenRef.current += 1;
      stopCameraTracks();
    };
  }, [open, retrySeq, stopCameraTracks]);

  const metrics = computeSelfieAspectMetrics(aspectRatio, customWidth, customHeight);

  function handleRetryCamera() {
    setCameraStage('starting');
    setRetrySeq((n) => n + 1);
  }

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      requestGenRef.current += 1;
      stopCameraTracks();
      setCameraStage('starting');
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent flush className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Rasio Bingkai Kamera</DialogTitle>
          <DialogDescription>
            Pilih proporsi bingkai foto selfie responden dan pantau pratinjau kamera secara
            langsung.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 p-5 md:grid-cols-[1.15fr_0.85fr] md:items-start">
          <div className="flex flex-col gap-2">
            <div className="relative flex h-72 w-full items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-[#060911] p-4">
              <div
                data-slot="selfie-ratio-mask-preview"
                style={{
                  aspectRatio: String(metrics.ratioValue),
                  width: `min(100%, calc(224px * ${metrics.ratioValue}))`,
                  maxHeight: '224px',
                }}
                className="relative flex items-center justify-center overflow-hidden rounded-xl border border-white/30 bg-zinc-950/90 transition-[aspect-ratio,width] duration-200"
              >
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
            </div>
            <p className="text-[11px] text-muted-foreground">
              Area di dalam garis terang adalah potongan foto yang tersimpan saat narasumber
              mengambil selfie.
            </p>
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
                        'flex flex-col items-start gap-0.5 rounded-xl px-3 py-2.5 text-left transition-colors ring-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected
                          ? 'bg-primary text-primary-foreground ring-primary shadow-[var(--shadow-clerk-btn-primary)]'
                          : 'bg-surface-tray text-foreground ring-border/75 hover:bg-muted/80',
                      )}
                    >
                      <span className="text-xs font-medium">{preset.label}</span>
                      <span
                        className={cn(
                          'text-[11px] leading-snug',
                          selected ? 'text-primary-foreground/75' : 'text-muted-foreground',
                        )}
                      >
                        {preset.description}
                      </span>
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
          <Button type="button" onClick={() => onOpenChange(false)}>
            Selesai
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
