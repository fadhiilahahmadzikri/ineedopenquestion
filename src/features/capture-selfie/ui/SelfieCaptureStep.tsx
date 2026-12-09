'use client';

import { ArrowLeftIcon, CameraIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import { CircularTriggerButton } from '@/shared/ui/circular-trigger-button';
import { enqueueSelfieUpload } from '../model/selfie-outbox';
import { useSelfieCamera } from '../model/use-selfie-camera';
import { FullscreenCameraOverlay } from './FullscreenCameraOverlay';

interface SelfieCaptureStepProps {
  sessionId: string;
  locale: string;
  mode: 'optional' | 'required';
  aspectRatioLabel: string;
  ratioValue: number;
  canGoBackToReview: boolean;
  onCapturedSuccess: (previewUrl: string) => void;
  onSkip?: () => void;
  onBackToReview?: () => void;
}

export function SelfieCaptureStep({
  sessionId,
  locale,
  mode,
  aspectRatioLabel,
  ratioValue,
  canGoBackToReview,
  onCapturedSuccess,
  onSkip,
  onBackToReview,
}: SelfieCaptureStepProps) {
  const t = useT(locale);
  const camera = useSelfieCamera(ratioValue);

  async function handleConfirmAndQueue() {
    if (!camera.captured) return;
    const { blob, mime } = camera.captured;
    const { previewUrl } = await enqueueSelfieUpload({
      sessionId,
      blob,
      mime,
    });
    camera.closeCamera();
    onCapturedSuccess(previewUrl);
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="space-y-1.5 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
          <h1 className="text-xl font-semibold tracking-tight">{t.selfieTitle}</h1>
          <span className="rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-xs text-muted-foreground">
            {aspectRatioLabel}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {mode === 'required' ? t.selfieSubtitleRequired : t.selfieSubtitleOptional}
        </p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6">
        <CircularTriggerButton
          label={t.selfieOpenCamera}
          onClick={camera.openCamera}
          icon={<CameraIcon className="size-7" aria-hidden="true" />}
          wrapperClassName="pb-1"
        />
        <p className="text-center text-xs text-muted-foreground">{t.selfieOpenCamera}</p>
      </div>

      <div className="flex flex-col items-center gap-2">
        {mode === 'optional' && onSkip ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 w-full max-w-xs rounded-xl"
            onClick={() => {
              camera.closeCamera();
              onSkip();
            }}
          >
            {t.selfieSkipPhoto}
          </Button>
        ) : null}

        {canGoBackToReview && onBackToReview ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 w-full max-w-xs rounded-xl text-muted-foreground"
            onClick={() => {
              camera.closeCamera();
              onBackToReview();
            }}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            {t.selfieBackToReview}
          </Button>
        ) : null}
      </div>

      <FullscreenCameraOverlay
        open={camera.isOpen}
        stage={camera.stage}
        locale={locale}
        aspectRatioLabel={aspectRatioLabel}
        ratioValue={ratioValue}
        facingMode={camera.facingMode}
        canFlip={camera.canFlip}
        blockedReason={camera.blockedReason}
        captureError={camera.captureError}
        videoRef={camera.videoRef}
        previewUrl={camera.previewUrl}
        onClose={camera.closeCamera}
        onFlip={camera.flipCamera}
        onRetry={camera.retryCamera}
        onTakePhoto={() =>
          void camera.takePhoto(t.errors.image_unreadable ?? 'Gagal mengambil foto.')
        }
        onRetake={camera.retakePhoto}
        onConfirm={() => void handleConfirmAndQueue()}
      />
    </div>
  );
}
