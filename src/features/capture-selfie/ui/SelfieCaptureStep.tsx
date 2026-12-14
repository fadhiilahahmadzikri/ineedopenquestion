'use client';

import { ArrowLeftIcon, CameraIcon, InfoIcon, SkipForwardIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { CircularTriggerButton } from '@/shared/ui/circular-trigger-button';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import { enqueueSelfieUpload } from '../model/selfie-outbox';
import { useSelfieCamera } from '../model/use-selfie-camera';
import { FullscreenCameraOverlay } from './FullscreenCameraOverlay';
import { SelfieDisclaimerButton } from './SelfieDisclaimerButton';

interface SelfieCaptureStepProps {
  sessionId: string;
  locale: string;
  mode: 'optional' | 'required';
  aspectRatioLabel: string;
  ratioValue: number;
  canGoBackToReview: boolean;
  pendingUploadCount?: number;
  pendingTranscriptCount?: number;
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
  pendingUploadCount = 0,
  pendingTranscriptCount = 0,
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
          <span className="rounded-md bg-muted/70 px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
            {aspectRatioLabel}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {mode === 'required' ? t.selfieSubtitleRequired : t.selfieSubtitleOptional}
        </p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6">
        <CircularTriggerButton
          label={t.selfieOpenCamera}
          onClick={camera.openCamera}
          icon={<CameraIcon className="size-7" aria-hidden="true" />}
          wrapperClassName="pb-1"
        />
        <p className="text-center text-xs text-muted-foreground">{t.selfieOpenCamera}</p>
      </div>

      <div className="flex items-center justify-center gap-5">
        {canGoBackToReview && onBackToReview ? (
          <button
            type="button"
            aria-label={t.selfieBackToReview}
            title={t.selfieBackToReview}
            onClick={() => {
              camera.closeCamera();
              onBackToReview();
            }}
            className="group inline-flex min-h-11 min-w-11 flex-col items-center gap-1.5 rounded-xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <SkeuomorphicShelter
              size="md"
              className="transition-transform group-hover:scale-105 group-active:scale-95"
            >
              <ArrowLeftIcon className="size-4" aria-hidden="true" />
            </SkeuomorphicShelter>
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.selfieShortBack}
            </span>
          </button>
        ) : null}

        {mode === 'optional' && onSkip ? (
          <button
            type="button"
            aria-label={t.selfieSkipPhoto}
            title={t.selfieSkipPhoto}
            onClick={() => {
              camera.closeCamera();
              onSkip();
            }}
            className="group inline-flex min-h-11 min-w-11 flex-col items-center gap-1.5 rounded-xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <SkeuomorphicShelter
              size="md"
              className="transition-transform group-hover:scale-105 group-active:scale-95"
            >
              <SkipForwardIcon className="size-4" aria-hidden="true" />
            </SkeuomorphicShelter>
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.selfieShortSkip}
            </span>
          </button>
        ) : null}

        <SelfieDisclaimerButton
          locale={locale}
          selfieMode={mode}
          aspectRatioLabel={aspectRatioLabel}
          defaultOpenOnceKey={`oq_selfie_privacy_seen:${sessionId}`}
        />
      </div>

      <div className="space-y-2">
        {pendingUploadCount > 0 || pendingTranscriptCount > 0 ? (
          <Alert>
            <Spinner />
            <AlertDescription className="text-xs">
              <strong>{t.reviewStillProcessingTitle}.</strong>{' '}
              {t.reviewStillProcessingBody(pendingUploadCount, pendingTranscriptCount)}
            </AlertDescription>
          </Alert>
        ) : null}

        <Alert>
          <InfoIcon className="size-4" aria-hidden="true" />
          <AlertDescription className="text-xs">{t.selfieNotFinalReminder}</AlertDescription>
        </Alert>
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
