'use client';

import type { BinaryQuestion, Polarity } from '@/entities/interview';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';

interface PolarityPickerProps {
  locale: string;
  question: BinaryQuestion;
  onSelect: (polarity: Polarity) => void;
}

export function PolarityPicker({ locale, question, onSelect }: PolarityPickerProps) {
  const t = useT(locale);
  return (
    <div className="flex flex-col gap-4 py-2 text-left">
      <h2 className="text-left text-base font-medium text-foreground">{t.chooseAnswerTitle}</h2>
      <div className="flex flex-col gap-2.5">
        <Button
          type="button"
          size="lg"
          className="h-12 w-full rounded-xl bg-white text-slate-950 hover:bg-white/90"
          onClick={() => onSelect('positive')}
        >
          {question.positive.label}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          className="h-12 w-full rounded-xl border border-white/[0.08] bg-white/[0.08] text-white hover:bg-white/[0.14]"
          onClick={() => onSelect('negative')}
        >
          {question.negative.label}
        </Button>
      </div>
    </div>
  );
}
