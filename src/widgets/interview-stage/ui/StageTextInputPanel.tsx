'use client';

import { useEffect, useRef, useState } from 'react';
import { MicIcon, SendHorizontalIcon } from 'lucide-react';
import { TEXT_ANSWER_MAX_LENGTH } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import { Textarea } from '@/shared/ui/textarea';

interface StageTextInputPanelProps {
  locale: string;
  value: string;
  canSwitchToVoice: boolean;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onSwitchToVoice: () => void;
  onCancel: () => void;
}

/**
 * Manual text response drawer panel for respondents unable or preferring not to speak.
 */
export function StageTextInputPanel({
  locale,
  value,
  canSwitchToVoice,
  onChange,
  onSubmit,
  onSwitchToVoice,
  onCancel,
}: StageTextInputPanelProps) {
  const t = useT(locale);
  const [validationError, setValidationError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const trimmedLength = value.trim().length;

  useEffect(() => {
    const focusInput = () => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const endPos = el.value.length;
      if (typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(endPos, endPos);
      }
    };

    const rafId = requestAnimationFrame(focusInput);
    const retryTimer = window.setTimeout(focusInput, 140);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(retryTimer);
    };
  }, []);

  function handleSubmit() {
    if (!trimmedLength) {
      setValidationError(t.textInputEmptyError);
      return;
    }
    setValidationError(null);
    onSubmit(value);
  }

  return (
    <div className="flex flex-col gap-3 py-1.5 text-left">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="stage-text-answer-input" className="text-sm font-semibold text-white">
          {t.textInputTitle}
        </label>
        <span className="font-mono text-[11px] text-white/65 tabular-nums">
          {t.textInputCharCount(value.length, TEXT_ANSWER_MAX_LENGTH)}
        </span>
      </div>

      <Textarea
        ref={textareaRef}
        id="stage-text-answer-input"
        autoFocus
        rows={4}
        maxLength={TEXT_ANSWER_MAX_LENGTH}
        value={value}
        placeholder={t.textInputPlaceholder}
        aria-invalid={Boolean(validationError)}
        aria-describedby={validationError ? 'stage-text-answer-error' : undefined}
        className="min-h-28 resize-y rounded-xl border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-white/50 focus-visible:border-white/40 focus-visible:ring-white/25"
        onChange={(event) => {
          if (validationError && event.target.value.trim().length > 0) {
            setValidationError(null);
          }
          onChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault();
            handleSubmit();
          }
        }}
      />

      {validationError ? (
        <p id="stage-text-answer-error" role="alert" className="text-xs font-medium text-rose-300">
          {validationError}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 pt-1">
        <Button
          type="button"
          size="lg"
          className="h-12 w-full rounded-xl bg-white text-slate-950 hover:bg-white/90"
          onClick={handleSubmit}
        >
          <SendHorizontalIcon className="size-4" aria-hidden="true" />
          {t.textInputSubmit}
        </Button>

        {canSwitchToVoice ? (
          <Button
            type="button"
            variant="ghost"
            className="h-11 w-full rounded-xl text-white/80 hover:bg-white/[0.08] hover:text-white"
            onClick={onSwitchToVoice}
          >
            <MicIcon className="size-4" aria-hidden="true" />
            {t.textInputSwitchToVoice}
          </Button>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          className="h-11 w-full rounded-xl text-white/65 hover:bg-white/[0.06] hover:text-white"
          onClick={onCancel}
        >
          {t.cancel}
        </Button>
      </div>
    </div>
  );
}
