'use client';

import { KeyboardIcon, Volume2Icon } from 'lucide-react';
import {
  AnswerSummary,
  isPreviouslyAnsweredRecord,
  type ActiveAnswerRecord,
} from '@/entities/answer';
import { useT } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';

interface SavedAnswerPreviewCardProps {
  locale: string;
  answer: ActiveAnswerRecord;
  polarityLabel: string | null;
  onReview: () => void;
}

export function SavedAnswerPreviewCard({
  locale,
  answer,
  polarityLabel,
  onReview,
}: SavedAnswerPreviewCardProps) {
  const t = useT(locale);

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#191A1E]/85 p-3.5 text-left">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="secondary">{t.savedAnswerBadge}</Badge>
        {polarityLabel ? (
          <Badge variant={answer.polarity === 'positive' ? 'default' : 'outline'}>
            {polarityLabel}
          </Badge>
        ) : answer.inputMethod === 'text' ? (
          <Badge variant="outline" className="gap-1 border-white/15 text-xs text-white/80">
            <KeyboardIcon className="size-3" aria-hidden="true" />
            {t.inputChoiceTextLabel}
          </Badge>
        ) : null}
      </div>
      <div className="mt-2 line-clamp-2">
        <AnswerSummary
          transcript={answer.transcript}
          transcriptStatus={answer.transcriptStatus}
          emptyLabel={
            answer.inputMethod === 'skip'
              ? isPreviouslyAnsweredRecord(answer)
                ? t.previouslyAnsweredNote
                : t.skippedAnswerNote
              : t.noSpeechDetected
          }
          pendingLabel={t.transcriptPending}
          failedLabel={t.transcriptFailed}
        />
      </div>
      <div className="mt-2.5 flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="border border-white/[0.08] bg-white/[0.08] text-white hover:bg-white/[0.14]"
          onClick={onReview}
        >
          <Volume2Icon data-icon="inline-start" aria-hidden="true" />
          {t.reviewSavedAnswer}
        </Button>
      </div>
    </div>
  );
}
