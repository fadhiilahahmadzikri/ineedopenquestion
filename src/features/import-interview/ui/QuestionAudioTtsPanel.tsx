'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CheckIcon,
  ChevronUpIcon,
  CopyIcon,
  ExternalLinkIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { ActionIconButton, ActionIconLink } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';

interface QuestionAudioTtsPanelProps {
  panelId: string;
  questionId: string;
  questionPrompt: string;
  onClose: () => void;
}

/**
 * Inline expandable Google Cloud Text-to-Speech demo iframe panel embedded cleanly within
 * QuestionAudioField without extra modal wrappers or popovers.
 */
export function QuestionAudioTtsPanel({
  panelId,
  questionId,
  questionPrompt,
  onClose,
}: QuestionAudioTtsPanelProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const trimmedPrompt = questionPrompt.trim();

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyPrompt() {
    if (!trimmedPrompt) return;
    try {
      await navigator.clipboard.writeText(trimmedPrompt);
      setCopiedPrompt(true);
      toast.success('Teks disalin. Tempel ke kolom teks di panel Google TTS.');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPrompt(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      toast.error('Gagal menyalin teks ke clipboard.');
    }
  }

  return (
    <div
      id={panelId}
      data-slot="question-tts-panel"
      className="mt-2.5 overflow-hidden rounded-xl border border-border/80 bg-surface-tray p-1.5 shadow-[var(--shadow-clerk-tray)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-1.5">
        <span className="text-xs font-medium text-foreground">Google Cloud TTS</span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={!trimmedPrompt}
            onClick={() => void handleCopyPrompt()}
            className="max-md:h-11 max-md:px-3"
          >
            {copiedPrompt ? (
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <CopyIcon data-icon="inline-start" aria-hidden="true" />
            )}
            <span>{copiedPrompt ? 'Tersalin' : 'Salin Teks'}</span>
          </Button>
          <ActionIconLink
            href={QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_URL}
            external
            variant="ghost"
            size="icon-sm"
            label="Buka di tab baru"
            icon={<ExternalLinkIcon className="size-3.5" aria-hidden="true" />}
          />
          <ActionIconButton
            variant="ghost"
            size="icon-sm"
            label="Tutup panel Google TTS"
            onClick={onClose}
            icon={<ChevronUpIcon className="size-4" aria-hidden="true" />}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border/75 bg-white">
        <iframe
          src={QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_URL}
          title={`${QUESTION_AUDIO_CONFIG.GOOGLE_TTS_EMBED_TITLE} (${questionId})`}
          loading="eager"
          allow="autoplay"
          className="block h-[clamp(440px,56dvh,580px)] w-full border-0 bg-white max-md:h-[62dvh]"
        />
      </div>

      <p className="px-1.5 pt-1.5 pb-0.5 text-[11px] leading-relaxed text-muted-foreground">
        Tempel teks di panel atas, unduh audio hasilnya, unggah ke R2 atau Google Drive, lalu tempel
        URL HTTPS ke kolom audio di atas.
      </p>
    </div>
  );
}
