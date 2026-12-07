'use client';

import { CheckIcon } from 'lucide-react';
import type { Polarity } from '@/entities/interview';
import { useT } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';

interface ConfirmAnswerProps {
  locale: string;
  transcript: string | null;
  polarity: Polarity | null;
  polarityLabel: string | null;
  onKeep: () => void;
  onChange: () => void;
}

export function ConfirmAnswer({
  locale,
  transcript,
  polarity,
  polarityLabel,
  onKeep,
  onChange,
}: ConfirmAnswerProps) {
  const t = useT(locale);

  return (
    <div className="flex flex-col gap-4 py-2">
      <h2 className="text-center text-base font-medium text-foreground">{t.confirmTitle}</h2>

      <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-background/70 p-4 text-center">
        <p className="text-sm leading-relaxed italic text-foreground">
          {transcript && transcript.trim().length > 0
            ? `“${transcript}”`
            : t.noSpeechDetected}
        </p>

        {polarity && polarityLabel ? (
          <div className="flex justify-center pt-1">
            <Badge variant={polarity === 'positive' ? 'default' : 'secondary'} className="gap-1">
              <span>{t.understoodAs}</span>
              <span>{polarityLabel}</span>
              <CheckIcon className="size-3" />
            </Badge>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <Button type="button" size="lg" className="h-12 w-full rounded-xl" onClick={onKeep}>
          {t.keepIt}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          className="h-12 w-full rounded-xl"
          onClick={onChange}
        >
          {t.changeIt}
        </Button>
      </div>
    </div>
  );
}
