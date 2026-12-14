'use client';

import { toast } from 'sonner';
import type { ActiveAnswerRecord } from '@/entities/answer';
import {
  formatSelfieAspectLabel,
  type InterviewDefinition,
  type ResolvedSelfieConfig,
} from '@/entities/interview';
import { SelfieCaptureStep } from '@/features/capture-selfie';
import { waitForAnswerOutboxSettled } from '@/features/submit-answer';
import { API_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Spinner } from '@/shared/ui/spinner';
import { AnswerReview } from '@/widgets/answer-review';
import { InterviewHeader, type VisitedQuestionNavItem } from '@/widgets/interview-header';
import { FinalConfirmationStep } from './FinalConfirmationStep';

export type PostReviewStage = 'review' | 'selfie' | 'final_confirm';

interface InterviewPostReviewStageProps {
  tenantId: string;
  sessionId: string;
  slug: string;
  definition: InterviewDefinition;
  selfieConfig: ResolvedSelfieConfig;
  answers: ActiveAnswerRecord[];
  activeQuestionId: string;
  previousQuestionId: string | null;
  visitedQuestions: VisitedQuestionNavItem[];
  postReviewStage: PostReviewStage;
  effectiveHasSelfie: boolean;
  skippedSelfie: boolean;
  selfieVersion: number;
  outbox: {
    pendingCount: number;
    failedCount: number;
    firstFailedCode: string | null;
    retry: () => void;
  };
  selfieOutbox: {
    hasPending: boolean;
    hasFailed: boolean;
    errorCode: string | null;
    localPreviewUrl: string | null;
    retry: () => void;
    waitUntilSettled: () => Promise<{ ok: true } | { ok: false; errorCode: string }>;
  };
  onGoBack: () => void;
  onSelectQuestion: (questionId: string) => void;
  onEditQuestion: (questionId: string) => void;
  onSetPostReviewStage: (stage: PostReviewStage) => void;
  onCapturedSelfie: () => void;
  onSkipSelfie: () => void;
}

/**
 * Post-question completion flow handling final answer review, optional/required selfie capture,
 * and final submission confirmation once all questions along the branch are answered.
 */
export function InterviewPostReviewStage({
  sessionId,
  slug,
  definition,
  selfieConfig,
  answers,
  activeQuestionId,
  previousQuestionId,
  visitedQuestions,
  postReviewStage,
  effectiveHasSelfie,
  skippedSelfie,
  selfieVersion,
  outbox,
  selfieOutbox,
  onGoBack,
  onSelectQuestion,
  onEditQuestion,
  onSetPostReviewStage,
  onCapturedSelfie,
  onSkipSelfie,
}: InterviewPostReviewStageProps) {
  const t = useT(definition.locale);

  const pendingTranscriptCount = answers.filter(
    (a) => a.transcriptStatus === 'pending',
  ).length;

  if (selfieConfig.mode === 'disabled') {
    if (!definition.settings.review.finalReview) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <Spinner className="size-6" />
          <p className="text-sm text-muted-foreground">{t.saving(outbox.pendingCount)}</p>
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col gap-4">
        <InterviewHeader
          slug={slug}
          locale={definition.locale}
          percent={100}
          previousQuestionId={previousQuestionId}
          currentQuestionId={activeQuestionId}
          visitedQuestions={visitedQuestions}
          isEditing={false}
          onGoBack={onGoBack}
          onSelectQuestion={onSelectQuestion}
        />
        <AnswerReview
          sessionId={sessionId}
          slug={slug}
          definition={definition}
          activeAnswers={answers}
          pendingCount={outbox.pendingCount}
          pendingTranscriptCount={pendingTranscriptCount}
          failedCount={outbox.failedCount}
          firstFailedCode={outbox.firstFailedCode}
          onRetrySync={outbox.retry}
          onEditQuestion={onEditQuestion}
        />
      </div>
    );
  }

  const aspectRatioLabel = formatSelfieAspectLabel(definition);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <InterviewHeader
        slug={slug}
        locale={definition.locale}
        percent={100}
        previousQuestionId={previousQuestionId}
        currentQuestionId={activeQuestionId}
        visitedQuestions={visitedQuestions}
        isEditing={false}
        onGoBack={onGoBack}
        onSelectQuestion={onSelectQuestion}
      />

      {postReviewStage === 'review' && definition.settings.review.finalReview ? (
        <AnswerReview
          sessionId={sessionId}
          slug={slug}
          definition={definition}
          activeAnswers={answers}
          pendingCount={outbox.pendingCount}
          pendingTranscriptCount={pendingTranscriptCount}
          failedCount={outbox.failedCount}
          firstFailedCode={outbox.firstFailedCode}
          onRetrySync={outbox.retry}
          onEditQuestion={onEditQuestion}
          onProceed={() =>
            onSetPostReviewStage(
              effectiveHasSelfie || skippedSelfie ? 'final_confirm' : 'selfie',
            )
          }
          proceedLabel={t.continueToSelfie}
        />
      ) : postReviewStage === 'selfie' ? (
        <SelfieCaptureStep
          sessionId={sessionId}
          locale={definition.locale}
          mode={selfieConfig.mode}
          aspectRatioLabel={aspectRatioLabel}
          ratioValue={selfieConfig.ratioValue}
          canGoBackToReview={definition.settings.review.finalReview}
          pendingUploadCount={outbox.pendingCount}
          pendingTranscriptCount={pendingTranscriptCount}
          onCapturedSuccess={onCapturedSelfie}
          onSkip={selfieConfig.mode === 'optional' ? onSkipSelfie : undefined}
          onBackToReview={() => onSetPostReviewStage('review')}
        />
      ) : (
        <FinalConfirmationStep
          sessionId={sessionId}
          slug={slug}
          locale={definition.locale}
          answerCount={answers.length}
          selfieMode={selfieConfig.mode}
          aspectRatioLabel={aspectRatioLabel}
          hasSelfie={effectiveHasSelfie}
          selfieSrc={
            effectiveHasSelfie
              ? (selfieOutbox.localPreviewUrl ??
                `${API_ROUTES.SESSION_SELFIE(sessionId)}?v=${selfieVersion}`)
              : null
          }
          ratioValue={selfieConfig.ratioValue}
          pendingCount={outbox.pendingCount}
          pendingTranscriptCount={pendingTranscriptCount}
          failedCount={outbox.failedCount}
          firstFailedCode={outbox.firstFailedCode}
          selfieSyncPending={selfieOutbox.hasPending}
          selfieSyncFailed={selfieOutbox.hasFailed}
          selfieSyncErrorCode={selfieOutbox.errorCode}
          onRetrySync={outbox.retry}
          onRetrySelfieSync={selfieOutbox.retry}
          onBeforeComplete={async () => {
            const answersOk = await waitForAnswerOutboxSettled(sessionId);
            if (!answersOk) {
              toast.error(t.syncFailedHint);
              return false;
            }
            const selfieRes = await selfieOutbox.waitUntilSettled();
            if (!selfieRes.ok) {
              toast.error(t.errors[selfieRes.errorCode] ?? t.selfieSyncFailed);
              return false;
            }
            return true;
          }}
          onChangeSelfie={() => onSetPostReviewStage('selfie')}
          onBackToReview={
            definition.settings.review.finalReview
              ? () => onSetPostReviewStage('review')
              : undefined
          }
        />
      )}
    </div>
  );
}
