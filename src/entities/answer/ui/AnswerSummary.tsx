'use client';

import type { Polarity } from '@/entities/interview/@x/answer';
import { Badge } from '@/shared/ui/badge';
import { Spinner } from '@/shared/ui/spinner';
import type { TranscriptStatus } from '../model/types';

interface AnswerSummaryProps {
  transcript: string | null;
  transcriptStatus?: TranscriptStatus;
  polarity?: Polarity | null;
  polarityLabel?: string | null;
  emptyLabel: string;
  pendingLabel?: string;
  failedLabel?: string;
}

export function AnswerSummary({
  transcript,
  transcriptStatus = 'none',
  polarity,
  polarityLabel,
  emptyLabel,
  pendingLabel,
  failedLabel,
}: AnswerSummaryProps) {
  const hasText = Boolean(transcript && transcript.trim().length > 0);
  return (
    <div className="flex flex-col gap-2">
      {polarity && polarityLabel ? (
        <div>
          <Badge variant={polarity === 'positive' ? 'default' : 'secondary'}>
            {polarityLabel}
          </Badge>
        </div>
      ) : null}
      {hasText ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{`“${transcript}”`}</p>
      ) : transcriptStatus === 'pending' && pendingLabel ? (
        <p className="flex items-center gap-2 text-sm leading-relaxed text-muted-foreground">
          <Spinner className="size-3.5" aria-hidden="true" />
          <span>{pendingLabel}</span>
        </p>
      ) : transcriptStatus === 'failed' && failedLabel ? (
        <p className="text-sm leading-relaxed text-amber-400/90">{failedLabel}</p>
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">{emptyLabel}</p>
      )}
    </div>
  );
}
