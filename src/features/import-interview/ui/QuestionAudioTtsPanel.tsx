'use client';

import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  CheckIcon,
  ChevronUpIcon,
  CopyIcon,
  ExternalLinkIcon,
  MicIcon,
  UploadIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton, ActionIconLink } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { TopperSelectField, type TopperSelectOption } from '@/shared/ui/topper-select';
import type { SelectableWebhookDestination } from './InterviewDestinationsSection';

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
  isRecordingActive?: boolean;
  studioOpen?: boolean;
  onOpenStudioTopper?: () => void;
  driveControls?: QuestionAudioTtsDriveControls;
  onClose: () => void;
}

/**
 * Clean inline Google Cloud Text-to-Speech iframe panel with a single Topper Studio trigger
 * and subtle Drive dropzone footer (hiding noisy capture toggles and colorful chrome).
 */
export function QuestionAudioTtsPanel({
  panelId,
  questionId,
  questionPrompt,
  isRecordingActive = false,
  studioOpen = false,
  onOpenStudioTopper,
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

  const driveOptions: readonly TopperSelectOption[] = driveControls
    ? driveControls.healthyDriveDestinations.map((dest) => ({
        value: dest.id,
        label: dest.meta?.accountEmail || dest.name,
      }))
    : [];

  return (
    <div
      id={panelId}
      data-slot="question-tts-panel"
      className="mt-2.5 overflow-hidden rounded-xl bg-surface-tray p-1.5 ring-1 ring-border/60 shadow-[var(--shadow-clerk-tray)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-1.5">
        <span className="text-xs font-medium text-foreground">Google Cloud TTS</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenStudioTopper ? (
            <Button
              type="button"
              variant={isRecordingActive || studioOpen ? 'secondary' : 'outline'}
              size="xs"
              onClick={onOpenStudioTopper}
              className="border-border/55 max-md:h-11 max-md:px-3"
            >
              <MicIcon data-icon="inline-start" aria-hidden="true" />
              <span>{isRecordingActive ? 'Merekam...' : 'Rekam / Studio'}</span>
            </Button>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={!trimmedPrompt}
            onClick={() => void handleCopyPrompt()}
            className="border-border/55 max-md:h-11 max-md:px-3"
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

      <div className="overflow-hidden rounded-lg bg-white">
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
            'mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors',
            dragOver ? 'bg-muted/60' : 'bg-background/45',
          )}
          style={
            dragOver
              ? {
                  backgroundImage:
                    'radial-gradient(64% 130% at 100% 50%, rgba(16, 185, 129, 0.14) 0%, transparent 78%)',
                }
              : undefined
          }
        >
          <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted-foreground">
            {driveControls.hasHealthyDrive
              ? `Unduh hasil audio lalu pilih atau seret ke sini (maks 4 MB) untuk otomatis masuk folder "${QUESTION_AUDIO_CONFIG.GDRIVE_AUDIO_FOLDER}".`
              : 'Hubungkan Google Drive agar hasil unduhan langsung tersimpan & terpasang otomatis.'}
          </p>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {driveOptions.length > 1 ? (
              <div className="w-44">
                <TopperSelectField
                  ariaLabel="Pilih akun Google Drive tujuan"
                  drawerTitle="Akun Google Drive"
                  value={driveControls.resolvedDriveId}
                  options={driveOptions}
                  disabled={driveControls.isUploading}
                  stacked
                  onValueChange={driveControls.onSelectDriveId}
                  className="h-8 min-h-8 text-xs md:min-h-8"
                />
              </div>
            ) : null}

            {driveControls.hasHealthyDrive ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={driveControls.isUploading}
                onClick={driveControls.onTriggerFilePicker}
                className="border-border/55 max-md:h-11 max-md:px-3"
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
                className="border-border/55 max-md:h-11 max-md:px-3"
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
          Tempel teks di panel atas, lalu rekam langsung lewat Studio atau unduh & tempel URL ke
          kolom audio.
        </p>
      )}
    </div>
  );
}
