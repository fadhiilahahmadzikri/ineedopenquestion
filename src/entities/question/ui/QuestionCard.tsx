'use client';

import type { Question } from '@/entities/interview/@x/question';
import { Button } from '@/shared/ui/button';

interface QuestionCardProps {
  question: Extract<Question, { type: 'open' | 'binary' }>;
  visuallyHidden?: boolean;
  skipLabel?: string;
  onSkip?: () => void;
  disabled?: boolean;
}

export function QuestionCard({
  question,
  visuallyHidden = false,
  skipLabel,
  onSkip,
  disabled,
}: QuestionCardProps) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <h1
        className={
          visuallyHidden
            ? 'sr-only'
            : 'text-2xl font-medium tracking-tight text-balance text-foreground sm:text-3xl'
        }
      >
        {question.prompt}
      </h1>
      {question.type === 'open' && question.optional && onSkip && skipLabel ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onSkip}
          disabled={disabled}
          className="mt-1 text-muted-foreground"
        >
          {skipLabel}
        </Button>
      ) : null}
    </div>
  );
}
