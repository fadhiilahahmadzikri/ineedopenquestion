'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckIcon } from 'lucide-react';
import type { Polarity } from '@/entities/interview';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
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

const CONFIRM_TRANSCRIPT_COLLAPSE_THRESHOLD = 160;

export function ConfirmAnswer({
  locale,
  transcript,
  polarity,
  polarityLabel,
  onKeep,
  onChange,
}: ConfirmAnswerProps) {
  const t = useT(locale);
  const trimmed = transcript?.trim() ?? '';
  const hasTranscript = trimmed.length > 0;
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (!expanded) {
        setOverflows(el.scrollHeight > el.clientHeight + 2);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, trimmed]);

  const isLongTranscript =
    hasTranscript && (overflows || trimmed.length > CONFIRM_TRANSCRIPT_COLLAPSE_THRESHOLD);

  return (
    <div className="flex flex-col gap-4 py-2">
      <h2 className="text-center text-base font-medium text-foreground">{t.confirmTitle}</h2>

      <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <div
          className={cn(
            expanded ? 'max-h-[46dvh] overflow-y-auto pr-1 text-left' : 'text-center',
          )}
        >
          <p
            ref={textRef}
            className={cn(
              'text-sm leading-relaxed italic text-foreground',
              !expanded && 'line-clamp-3',
            )}
          >
            {hasTranscript ? `“${trimmed}”` : t.noSpeechDetected}
          </p>
        </div>

        {isLongTranscript ? (
          <div className={expanded ? 'flex justify-end pt-1' : 'flex justify-center pt-0.5'}>
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="text-xs font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
            >
              {expanded ? t.showLessAnswer : t.showMoreAnswer}
            </button>
          </div>
        ) : null}

        {polarity && polarityLabel ? (
          <div className="flex justify-center pt-1">
            <Badge variant={polarity === 'positive' ? 'default' : 'secondary'} className="gap-1">
              <span>{t.understoodAs}</span>
              <span>{polarityLabel}</span>
              <CheckIcon className="size-3" aria-hidden="true" />
            </Badge>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <Button
          type="button"
          size="lg"
          className="h-12 w-full rounded-xl bg-white text-slate-950 hover:bg-white/90"
          onClick={onKeep}
        >
          {t.keepIt}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          className="h-12 w-full rounded-xl bg-white/10 text-white hover:bg-white/15"
          onClick={onChange}
        >
          {t.changeIt}
        </Button>
      </div>
    </div>
  );
}
