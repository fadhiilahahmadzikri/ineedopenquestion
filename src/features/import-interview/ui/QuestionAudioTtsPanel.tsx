'use client';

import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  CheckIcon,
  ChevronUpIcon,
  CopyIcon,
  ExternalLinkIcon,
  UploadIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton, ActionIconLink } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import type { SelectableWebhookDestination } from './InterviewDestinationsSection';
import {
  QuestionAudioRecorderDock,
  type QuestionAudioRecorderDockProps,
} from './QuestionAudioRecorderDock';

export interface QuestionAudioTtsDriveControls {
  hasHealthyDrive: boolean;
  isUploading: boolean;
  isReconnect: boolean;
  healthyDriveDestinations: readonly SelectableWebhookDestination[];
  resolvedDriveId: string;
  onSelectDriveId: (id: string) => void;
  onTriggerFilePicker: () => void;
  onDropAudioFile: (file: File) => void;
  onOpenConsent: () => void;
}

interface QuestionAudioTtsPanelProps {
  panelId: string;
  questionId: string;
  questionPrompt: string;
  recorderDockProps?: QuestionAudioRecorderDockProps;
  driveControls?: QuestionAudioTtsDriveControls;
  onClose: () => void;
}

/**
 * Inline expandable Google Cloud Text-to-Speech demo iframe panel embedded cleanly within
 * QuestionAudioField with copy-text helper and direct Google Drive auto-upload dropzone.
 */
export function QuestionAudioTtsPanel({
  panelId,
  questionId,
  questionPrompt,
  recorderDockProps,
  driveControls,
  onClose,
}: QuestionAudioTtsPanelProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [dragOver, setDragOver] = useState(false);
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

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    if (!driveControls || driveControls.isUploading) return;
    e.preventDefault();
    setDragOver(true);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    if (!driveControls || driveControls.isUploading) return;
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      driveControls.onDropAudioFile(dropped);
    }
  }

  return (
    <div
      id={panelId}
      data-slot="question-tts-panel"
      className="mt-2.5 overflow-hidden rounded-xl border border-border/80 bg-surface-tray p-1.5 shadow-[var(--shadow-clerk-tray)]"
    >
      <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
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
        {recorderDockProps ? <QuestionAudioRecorderDock {...recorderDockProps} embedded /> : null}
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

      {driveControls ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            'mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors',
            dragOver
              ? 'border-emerald-500/60 bg-emerald-500/10'
              : 'border-border/60 bg-background/50',
          )}
        >
          <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted-foreground">
            {driveControls.hasHealthyDrive
              ? `Unduh audio dari panel atas, lalu pilih atau seret file ke sini (maks 4 MB) untuk otomatis diunggah ke folder "${QUESTION_AUDIO_CONFIG.GDRIVE_AUDIO_FOLDER}" & diisi tautannya.`
              : 'Hubungkan Google Drive agar audio hasil unduhan bisa langsung diunggah & diisi tautan publiknya.'}
          </p>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {driveControls.healthyDriveDestinations.length > 1 ? (
              <select
                aria-label="Pilih akun Google Drive tujuan"
                value={driveControls.resolvedDriveId}
                disabled={driveControls.isUploading}
                onChange={(e) => driveControls.onSelectDriveId(e.target.value)}
                className="h-8 max-w-44 truncate rounded-md border border-border/80 bg-input-surface px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11"
              >
                {driveControls.healthyDriveDestinations.map((dest) => (
                  <option key={dest.id} value={dest.id}>
                    {dest.meta?.accountEmail || dest.name}
                  </option>
                ))}
              </select>
            ) : null}

            {driveControls.hasHealthyDrive ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={driveControls.isUploading}
                onClick={driveControls.onTriggerFilePicker}
                className="max-md:h-11 max-md:px-3"
              >
                <UploadIcon data-icon="inline-start" aria-hidden="true" />
                <span>Unggah Audio ke Drive</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={driveControls.onOpenConsent}
                className="max-md:h-11 max-md:px-3"
              >
                <span>
                  {driveControls.isReconnect ? 'Hubungkan Ulang Google' : 'Hubungkan Google Drive'}
                </span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <p className="px-1.5 pt-1.5 pb-0.5 text-[11px] leading-relaxed text-muted-foreground">
          Tempel teks di panel atas, unduh audio hasilnya, unggah ke Google Drive, lalu tempel URL
          HTTPS ke kolom audio di atas.
        </p>
      )}
    </div>
  );
}

