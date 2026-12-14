'use client';

import { KeyboardIcon, MicIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';

interface StageInputChoicePanelProps {
  locale: string;
  onChooseVoice: () => void;
  onChooseText: () => void;
  onDismiss: () => void;
}

/**
 * Conversational per-question input picker inside the bottom drawer:
 * top button selects voice recording, bottom button opens manual typing.
 */
export function StageInputChoicePanel({
  locale,
  onChooseVoice,
  onChooseText,
  onDismiss,
}: StageInputChoicePanelProps) {
  const t = useT(locale);

  return (
    <div className="flex flex-col gap-3.5 py-2 text-left">
      <div className="space-y-1">
        <p className="text-base leading-snug font-semibold text-white">{t.inputChoiceTitle}</p>
        <p className="text-xs leading-relaxed text-white/75">{t.inputChoiceSubtitle}</p>
      </div>

      <div className="flex flex-col gap-2.5">
        <Button
          type="button"
          size="lg"
          className="h-auto min-h-14 w-full justify-start gap-3 rounded-xl bg-white px-4 py-3 text-left text-slate-950 hover:bg-white/90"
          onClick={onChooseVoice}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-950/10">
            <MicIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col items-start">
            <span className="text-sm font-semibold">{t.inputChoiceVoiceLabel}</span>
            <span className="text-xs font-normal text-slate-600">{t.inputChoiceVoiceHint}</span>
          </span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-auto min-h-14 w-full justify-start gap-3 rounded-xl border-white/15 bg-white/[0.06] px-4 py-3 text-left text-white hover:bg-white/[0.12] hover:text-white"
          onClick={onChooseText}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
            <KeyboardIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col items-start">
            <span className="text-sm font-semibold">{t.inputChoiceTextLabel}</span>
            <span className="text-xs font-normal text-white/70">{t.inputChoiceTextHint}</span>
          </span>
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        className="h-11 w-full rounded-xl text-white/70 hover:bg-white/[0.06] hover:text-white"
        onClick={onDismiss}
      >
        {t.cancel}
      </Button>
    </div>
  );
}
