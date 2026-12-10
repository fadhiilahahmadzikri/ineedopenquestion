'use client';

import type { CSSProperties, RefObject } from 'react';
import {
  AlertTriangleIcon,
  CheckIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SwitchCameraIcon,
  XIcon,
} from 'lucide-react';
import { useT } from '@/shared/i18n';
import { useHotkey } from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';
import { HotkeysScopeGate } from '@/shared/ui/app-hotkeys-provider';
import { Button } from '@/shared/ui/button';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import type { CameraBlockedReason, CameraFacingMode } from '@/shared/lib/voice';
import type { SelfieCameraStage } from '../model/use-selfie-camera';

interface FullscreenCameraOverlayProps {
  open: boolean;
  stage: SelfieCameraStage;
  locale: string;
  aspectRatioLabel: string;
  ratioValue: number;
  facingMode: CameraFacingMode;
  canFlip: boolean;
  blockedReason: CameraBlockedReason | null;
  captureError: string | null;
  videoRef: RefObject<HTMLVideoElement | null>;
  previewUrl: string | null;
  onClose: () => void;
  onFlip: () => void;
  onRetry: () => void;
  onTakePhoto: () => void;
  onRetake: () => void;
  onConfirm: () => void;
}

function CameraEscapeHotkey({ onClose }: { onClose: () => void }) {
  useHotkey('Escape', () => {
    onClose();
  });
  return null;
}

export function FullscreenCameraOverlay({
  open,
  stage,
  locale,
  aspectRatioLabel,
  ratioValue,
  facingMode,
  canFlip,
  blockedReason,
  captureError,
  videoRef,
  previewUrl,
  onClose,
  onFlip,
  onRetry,
  onTakePhoto,
  onRetake,
  onConfirm,
}: FullscreenCameraOverlayProps) {
  const t = useT(locale);

  if (!open) return null;

  const viewfinderStyle: CSSProperties = {
    width: `min(92vw, calc(64dvh * ${ratioValue}), 720px)`,
    aspectRatio: String(ratioValue),
  };

  let blockedTitle = t.selfieCameraDeniedTitle;
  let blockedBody = t.selfieCameraDeniedHint;
  if (blockedReason === 'no_device') {
    blockedTitle = t.selfieCameraNoDeviceTitle;
    blockedBody = t.selfieCameraNoDeviceHint;
  } else if (blockedReason === 'busy') {
    blockedTitle = t.selfieCameraBusyTitle;
    blockedBody = t.selfieCameraBusyHint;
  } else if (blockedReason === 'insecure_or_unsupported') {
    blockedTitle = t.selfieCameraInsecureTitle;
    blockedBody = t.selfieCameraInsecureHint;
  }

  return (
    <HotkeysScopeGate scope="camera-overlay" exclusive enabled={open}>
      <CameraEscapeHotkey onClose={onClose} />
      <div
        role="dialog"
      aria-modal="true"
      aria-label={t.selfieTitle}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white select-none"
    >
      <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t.selfieCloseCamera}
          className="size-11 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <XIcon className="size-5" aria-hidden="true" />
        </Button>

        <span className="rounded-md bg-white/12 px-2.5 py-1 text-xs font-medium tabular-nums text-white/95">
          {aspectRatioLabel}
        </span>

        {canFlip && stage === 'live' ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onFlip}
            aria-label={t.selfieFlipCamera}
            className="size-11 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <SwitchCameraIcon className="size-5" aria-hidden="true" />
          </Button>
        ) : (
          <span className="size-11" aria-hidden="true" />
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4">
        {stage === 'blocked' ? (
          <div className="flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-white/15 bg-zinc-900 p-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
              <AlertTriangleIcon className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <p className="text-base font-medium text-white">{blockedTitle}</p>
              <p className="text-sm text-zinc-300">{blockedBody}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={onRetry}
              className="min-h-11 border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
              {t.selfieRetryCamera}
            </Button>
          </div>
        ) : (
          <div
            style={viewfinderStyle}
            className="relative overflow-hidden rounded-2xl border border-white/25 bg-zinc-950"
          >
            {stage === 'starting' ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-300">
                <Spinner className="size-6" />
                <span className="text-xs">{t.selfieCameraStarting}</span>
              </div>
            ) : null}

            {stage === 'live' ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  'h-full w-full object-cover',
                  facingMode === 'user' && '-scale-x-100',
                )}
              />
            ) : null}

            {stage === 'preview' && previewUrl ? (
              /* Local cropped blob preview aligned 1:1 with target admin frame */
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={previewUrl} alt={t.selfieTitle} className="h-full w-full object-cover" />
            ) : null}
          </div>
        )}

        {captureError ? (
          <p role="alert" className="text-center text-xs text-rose-300">
            {captureError}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-center px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {stage === 'live' ? (
          <button
            type="button"
            onClick={onTakePhoto}
            aria-label={t.selfieTakePhoto}
            className="flex size-[72px] items-center justify-center rounded-full border-4 border-white/85 bg-transparent p-1 transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <span className="h-full w-full rounded-full bg-white" aria-hidden="true" />
          </button>
        ) : null}

        {stage === 'preview' ? (
          <div className="flex items-center justify-center gap-8">
            <button
              type="button"
              onClick={onRetake}
              aria-label={t.selfieRetakePhoto}
              title={t.selfieRetakePhoto}
              className="group inline-flex min-h-12 min-w-12 flex-col items-center gap-1.5 rounded-xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <SkeuomorphicShelter
                size="lg"
                className="rounded-full transition-transform group-hover:scale-105 group-active:scale-95"
              >
                <RotateCcwIcon className="size-5" aria-hidden="true" />
              </SkeuomorphicShelter>
              <span className="text-[11px] font-medium text-white/85">
                {t.selfieShortRetake}
              </span>
            </button>

            <button
              type="button"
              onClick={onConfirm}
              aria-label={t.selfieConfirmPhoto}
              title={t.selfieConfirmPhoto}
              className="group inline-flex min-h-12 min-w-12 flex-col items-center gap-1.5 rounded-xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <SkeuomorphicShelter
                size="lg"
                tone="success"
                className="rounded-full transition-transform group-hover:scale-105 group-active:scale-95"
              >
                <CheckIcon className="size-5" aria-hidden="true" />
              </SkeuomorphicShelter>
              <span className="text-[11px] font-medium text-emerald-300">
                {t.selfieShortConfirm}
              </span>
            </button>
          </div>
        ) : null}

        {stage !== 'live' && stage !== 'preview' ? (
          <div className="h-[72px]" aria-hidden="true" />
        ) : null}
      </div>
      </div>
    </HotkeysScopeGate>
  );
}
