'use client';

import type { Polarity } from '@/entities/interview/@x/answer';
import { Badge } from '@/shared/ui/badge';

interface AnswerSummaryProps {
  transcript: string | null;
  polarity?: Polarity | null;
  polarityLabel?: string | null;
  emptyLabel: string;
}

export function AnswerSummary({
  transcript,
  polarity,
  polarityLabel,
  emptyLabel,
}: AnswerSummaryProps) {
  return (
    <div className="flex flex-col gap-2">
      {polarity && polarityLabel ? (
        <div>
          <Badge variant={polarity === 'positive' ? 'default' : 'secondary'}>
            {polarityLabel}
          </Badge>
        </div>
      ) : null}
      <p className="text-sm leading-relaxed text-muted-foreground">
        {transcript && transcript.trim().length > 0 ? `“${transcript}”` : emptyLabel}
      </p>
    </div>
  );
}
