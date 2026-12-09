'use client';

import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CameraIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
} from 'lucide-react';
import { CompleteInterviewButton } from '@/features/complete-interview';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Spinner } from '@/shared/ui/spinner';

interface FinalConfirmationStepProps {
  sessionId: string;
  slug: string;
  locale: string;
  answerCount: number;
  selfieMode: 'optional' | 'required';
  hasSelfie: boolean;
  selfieSrc: string | null;
  ratioValue: number;
  pendingCount: number;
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
  hasSelfie,
  selfieSrc,
  ratioValue,
  pendingCount,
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
  const submitDisabled = failedCount > 0 || selfieSyncFailed || selfieMissingWhenRequired;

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

      <Card className="border-border/70">
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2Icon className="size-4 text-emerald-500" aria-hidden="true" />
              <span className="text-sm font-medium text-foreground">
                {t.finalConfirmAnswersCount(answerCount)}
              </span>
            </div>
            <Badge variant="secondary" className="text-xs">
              Siap
            </Badge>
          </div>

          <div className="space-y-3 rounded-xl border border-border/60 bg-muted/10 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CameraIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-sm font-medium text-foreground">
                  {hasSelfie ? t.finalConfirmSelfieCaptured : t.finalConfirmSelfieSkipped}
                </span>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={onChangeSelfie}>
                {hasSelfie ? t.selfieChangePhoto : t.selfieTakePhoto}
              </Button>
            </div>

            {hasSelfie && selfieSrc ? (
              <div
                className="mx-auto w-full max-w-[220px] overflow-hidden rounded-xl border border-border/70 bg-muted"
                style={{ aspectRatio: String(ratioValue) }}
              >
                {/* Local ObjectURL while background job uploads, then private proxy URL */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selfieSrc}
                  alt={t.selfieTitle}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}

            {selfieSyncPending ? (
              <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Spinner className="size-3.5" />
                <span>{t.selfieSyncPending}</span>
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="mt-auto flex flex-col gap-2 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <CompleteInterviewButton
          sessionId={sessionId}
          slug={slug}
          locale={locale}
          disabled={submitDisabled}
          onBeforeComplete={onBeforeComplete}
        />

        {onBackToReview ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full rounded-xl text-muted-foreground"
            onClick={onBackToReview}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            {t.selfieBackToReview}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
