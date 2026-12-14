'use client';

import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CameraIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
} from 'lucide-react';
import { SelfieDisclaimerButton } from '@/features/capture-selfie';
import { CompleteInterviewButton, RespondentCompletionDock } from '@/features/complete-interview';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { ShimmerImage } from '@/shared/ui/shimmer-image';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';

interface FinalConfirmationStepProps {
  sessionId: string;
  slug: string;
  locale: string;
  answerCount: number;
  selfieMode: 'optional' | 'required';
  aspectRatioLabel?: string;
  hasSelfie: boolean;
  selfieSrc: string | null;
  ratioValue: number;
  pendingCount: number;
  pendingTranscriptCount?: number;
  failedCount: number;
  firstFailedCode: string | null;
  selfieSyncPending: boolean;
  selfieSyncFailed: boolean;
  selfieSyncErrorCode: string | null;
  onRetrySync: () => void;
  onRetrySelfieSync: () => void;
  onBeforeComplete: () => Promise<boolean>;
  onChangeSelfie: () => void;
  onBackToReview?: () => void;
}

export function FinalConfirmationStep({
  sessionId,
  slug,
  locale,
  answerCount,
  selfieMode,
  aspectRatioLabel,
  hasSelfie,
  selfieSrc,
  ratioValue,
  pendingCount,
  pendingTranscriptCount = 0,
  failedCount,
  firstFailedCode,
  selfieSyncPending,
  selfieSyncFailed,
  selfieSyncErrorCode,
  onRetrySync,
  onRetrySelfieSync,
  onBeforeComplete,
  onChangeSelfie,
  onBackToReview,
}: FinalConfirmationStepProps) {
  const t = useT(locale);
  const selfieMissingWhenRequired = selfieMode === 'required' && !hasSelfie;
  const hasBusyProcess =
    pendingCount > 0 || pendingTranscriptCount > 0 || selfieSyncPending;
  const submitDisabled =
    hasBusyProcess || failedCount > 0 || selfieSyncFailed || selfieMissingWhenRequired;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">{t.finalConfirmTitle}</h1>
        <p className="text-sm text-muted-foreground">{t.finalConfirmSubtitle}</p>
      </div>

      {pendingCount > 0 || failedCount > 0 ? (
        <Alert variant={failedCount > 0 ? 'destructive' : 'default'}>
          {failedCount > 0 ? <AlertTriangleIcon /> : <Spinner className="size-4" />}
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {failedCount > 0
                ? `${t.syncFailedHint}${firstFailedCode ? ` (${firstFailedCode})` : ''}`
                : t.saving(pendingCount)}
            </span>
            {failedCount > 0 ? (
              <Button type="button" size="sm" variant="outline" onClick={onRetrySync}>
                <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                {t.retrySync}
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {selfieSyncFailed ? (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {selfieSyncErrorCode
                ? (t.errors[selfieSyncErrorCode] ?? t.selfieSyncFailed)
                : t.selfieSyncFailed}
            </span>
            <Button type="button" size="sm" variant="outline" onClick={onRetrySelfieSync}>
              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
              {t.retrySync}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <GroupedSection>
        <GroupedList>
          <GroupedListItem className="flex items-center gap-3 py-3">
            <SkeuomorphicShelter size="sm" tone="success">
              <CheckCircle2Icon className="size-4" aria-hidden="true" />
            </SkeuomorphicShelter>
            <span className="text-sm font-medium text-foreground">
              {t.finalConfirmAnswersCount(answerCount)}
            </span>
          </GroupedListItem>

          <GroupedListItem className="space-y-3 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <SkeuomorphicShelter size="sm" tone={hasSelfie ? 'success' : 'neutral'}>
                  <CameraIcon className="size-4" aria-hidden="true" />
                </SkeuomorphicShelter>
                <span className="truncate text-sm font-medium text-foreground">
                  {hasSelfie ? t.finalConfirmSelfieCaptured : t.finalConfirmSelfieSkipped}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <SelfieDisclaimerButton
                  locale={locale}
                  selfieMode={selfieMode}
                  aspectRatioLabel={aspectRatioLabel}
                  compact
                />
                <button
                  type="button"
                  disabled={hasBusyProcess}
                  onClick={onChangeSelfie}
                  aria-label={hasSelfie ? t.selfieChangePhoto : t.selfieTakePhoto}
                  title={hasSelfie ? t.selfieChangePhoto : t.selfieTakePhoto}
                  className="group inline-flex size-11 items-center justify-center rounded-xl transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-45"
                >
                  <SkeuomorphicShelter
                    size="sm"
                    className="transition-transform group-hover:scale-105 group-active:scale-95"
                  >
                    {hasSelfie ? (
                      <RotateCcwIcon className="size-4" aria-hidden="true" />
                    ) : (
                      <CameraIcon className="size-4" aria-hidden="true" />
                    )}
                  </SkeuomorphicShelter>
                </button>
              </div>
            </div>

            {hasSelfie && selfieSrc ? (
              <ShimmerImage
                src={selfieSrc}
                alt={t.selfieTitle}
                aspectRatio={ratioValue}
                className="mx-auto w-full max-w-[220px] rounded-xl border border-border/70 bg-muted"
                imgClassName="object-cover"
              />
            ) : null}

            {selfieSyncPending ? (
              <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Spinner className="size-3.5" />
                <span>{t.selfieSyncPending}</span>
              </p>
            ) : null}
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <RespondentCompletionDock
        locale={locale}
        pendingUploadCount={pendingCount}
        pendingTranscriptCount={pendingTranscriptCount}
        selfieSyncPending={selfieSyncPending}
        hasBlockingError={failedCount > 0 || selfieSyncFailed || selfieMissingWhenRequired}
        renderAction={(dockDisabled) => (
          <CompleteInterviewButton
            sessionId={sessionId}
            slug={slug}
            locale={locale}
            disabled={dockDisabled || submitDisabled}
            onBeforeComplete={onBeforeComplete}
          />
        )}
        secondaryAction={
          onBackToReview ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={hasBusyProcess}
              className="min-h-11 w-full rounded-xl text-muted-foreground"
              onClick={onBackToReview}
            >
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              {t.selfieBackToReview}
            </Button>
          ) : null
        }
      />
    </div>
  );
}
