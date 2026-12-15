'use client';

import {
  FileTextIcon,
  KeyboardIcon,
  MessageSquareTextIcon,
  PlayCircleIcon,
} from 'lucide-react';
import type { ResolvedPromptMedia } from '@/entities/interview';
import { MicButton } from '@/features/record-answer';
import type { OpenInputMode } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

interface StageBottomActionsProps {
  locale: string;
  questionType: 'open' | 'binary';
  openInputMode: OpenInputMode;
  hasExistingAnswer: boolean;
  controlsUnlocked: boolean;
  isDrawerOpen: boolean;
  showPrimer: boolean;
  hasBlockedReason: boolean;
  showQuestionTextButton: boolean;
  promptMedia: ResolvedPromptMedia | null;
  isInlineMediaVisible: boolean;
  outboxPendingCount: number;
  outboxFailedCount: number;
  outboxFirstFailedCode: string | null;
  onRetryOutbox: () => void;
  onOpenQuestionText: () => void;
  onReplayInlineMedia: () => void;
  onPrimaryAction: () => void;
}

/**
 * Bottom action dock for the respondent stage handling sync alerts, optional text/media
 * reopeners, and the primary answer CTA (binary choice, voice mic, or manual typing).
 */
export function StageBottomActions({
  locale,
  questionType,
  openInputMode,
  hasExistingAnswer,
  controlsUnlocked,
  isDrawerOpen,
  showPrimer,
  hasBlockedReason,
  showQuestionTextButton,
  promptMedia,
  isInlineMediaVisible,
  outboxPendingCount,
  outboxFailedCount,
  outboxFirstFailedCode,
  onRetryOutbox,
  onOpenQuestionText,
  onReplayInlineMedia,
  onPrimaryAction,
}: StageBottomActionsProps) {
  const t = useT(locale);

  return (
    <div className="flex flex-col items-center gap-4">
      {outboxPendingCount > 0 ? (
        <p className="text-xs text-muted-foreground">{t.saving(outboxPendingCount)}</p>
      ) : null}

      {outboxFailedCount > 0 ? (
        <Alert variant="destructive" className="w-full">
          <AlertDescription className="flex items-center justify-between gap-2">
            <span className="text-xs">
              {outboxFirstFailedCode
                ? (t.errors[outboxFirstFailedCode] ?? t.syncFailedHint)
                : t.syncFailedHint}
            </span>
            <button
              type="button"
              onClick={onRetryOutbox}
              className="shrink-0 text-xs font-medium underline underline-offset-4"
            >
              {t.retrySync}
            </button>
          </AlertDescription>
        </Alert>
      ) : null}

      {showQuestionTextButton || (promptMedia && !isInlineMediaVisible && controlsUnlocked) ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {showQuestionTextButton ? (
            <Button
              type="button"
              variant="ghost"
              size="default"
              className="min-h-11 gap-2 px-4 text-sm font-medium text-foreground/80 hover:bg-transparent hover:text-foreground"
              disabled={isDrawerOpen}
              onClick={onOpenQuestionText}
            >
              <FileTextIcon className="size-4" aria-hidden="true" />
              {t.viewQuestionText}
            </Button>
          ) : null}
          {promptMedia && !isInlineMediaVisible ? (
            <Button
              type="button"
              variant="outline"
              size="default"
              className="min-h-11 gap-2 rounded-xl border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-white hover:bg-white/[0.12]"
              disabled={isDrawerOpen}
              onClick={onReplayInlineMedia}
            >
              <PlayCircleIcon className="size-4" aria-hidden="true" />
              {promptMedia.mode === 'image' ? t.promptMediaViewImage : t.promptMediaOpenReplay}
            </Button>
          ) : null}
        </div>
      ) : null}

      {!controlsUnlocked ? null : questionType === 'binary' ? (
        <Button
          type="button"
          size="lg"
          className="mb-2 h-12 w-full max-w-xs rounded-xl bg-white text-slate-950 hover:bg-white/90"
          disabled={isDrawerOpen}
          onClick={onPrimaryAction}
        >
          {hasExistingAnswer ? t.reviewSavedAnswer : t.tapToChoose}
        </Button>
      ) : !showPrimer && !hasBlockedReason ? (
        <MicButton
          label={
            hasExistingAnswer
              ? t.reviewSavedAnswer
              : openInputMode === 'text_only'
                ? t.tapToType
                : openInputMode === 'per_question'
                  ? t.tapToChooseInput
                  : t.tapToAnswer
          }
          icon={
            !hasExistingAnswer && openInputMode === 'text_only' ? (
              <KeyboardIcon className="size-7" aria-hidden="true" />
            ) : !hasExistingAnswer && openInputMode === 'per_question' ? (
              <MessageSquareTextIcon className="size-7" aria-hidden="true" />
            ) : undefined
          }
          disabled={isDrawerOpen}
          onClick={onPrimaryAction}
        />
      ) : null}
    </div>
  );
}
