'use client';

import { useState } from 'react';
import {
  CaptionsIcon,
  EyeIcon,
  InfoIcon,
  SparklesIcon,
  SpeechIcon,
  SquareIcon,
  Volume2Icon,
} from 'lucide-react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { useQuestionAudioField } from '../model/use-question-audio-field';
import { QuestionAudioTtsPanel } from './QuestionAudioTtsPanel';
import { QuestionMascotPreviewModal } from './QuestionMascotPreviewModal';
import { QuestionSrtDialog } from './QuestionSrtDialog';

interface QuestionAudioFieldProps {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  questionId: string;
  questionPrompt?: string;
  label?: string;
  value: string;
  srtValue?: string;
  cacheKeyValue?: string;
  enableTtsGenerator?: boolean;
  onChange: (nextValue: string) => void;
  onSrtGenerated?: (next: { srt: string; cacheKey?: string }) => void;
  onSrtChange?: (nextSrt: string) => void;
  onSyncQuestionPrompt?: (nextPrompt: string) => void;
  error?: string;
  onBlur?: () => void;
}

export function QuestionAudioField({
  interviewId,
  locale = 'id-ID',
  questionId,
  questionPrompt = '',
  label = 'Audio Suara Pertanyaan (opsional, Google Drive / URL HTTPS)',
  value,
  srtValue = '',
  cacheKeyValue = '',
  enableTtsGenerator = true,
  onChange,
  onSrtGenerated,
  onSrtChange,
  onSyncQuestionPrompt,
  error,
  onBlur,
}: QuestionAudioFieldProps) {
  const [ttsOpenForId, setTtsOpenForId] = useState<string | null>(null);
  const ttsPanelId = `q-tts-panel-${questionId}`;
  const ttsOpen = enableTtsGenerator && ttsOpenForId === questionId;

  const audio = useQuestionAudioField({
    interviewId,
    locale,
    questionId,
    questionPrompt,
    value,
    srtValue,
    onChange,
    onSrtGenerated,
    onSyncQuestionPrompt,
    error,
    onBlur,
  });

  return (
    <Field data-invalid={Boolean(audio.displayedError)}>
      <div className="flex items-center gap-1.5">
        <FieldLabel htmlFor={`q-audio-${questionId}`}>{label}</FieldLabel>
        <Tooltip open={audio.driveTipOpen} onOpenChange={audio.setDriveTipOpen}>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label="Info akses audio Google Drive"
                className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            }
          >
            <InfoIcon className="size-3.5" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs leading-snug">
            Jika memakai Google Drive, setel akses berbagi ke &ldquo;Siapa saja yang memiliki
            link&rdquo;.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Input
          id={`q-audio-${questionId}`}
          type="url"
          placeholder="Contoh: https://drive.google.com/file/d/.../view"
          value={value}
          aria-invalid={Boolean(audio.displayedError) || undefined}
          onPaste={audio.handleUrlPaste}
          onChange={(e) => audio.handleUrlChange(e.target.value)}
          onBlur={audio.handleUrlBlur}
          className="min-w-[12rem] flex-1"
        />
        {enableTtsGenerator ? (
          <ActionIconButton
            label={ttsOpen ? 'Tutup generator audio Google TTS' : 'Buat audio lewat Google TTS'}
            variant={ttsOpen ? 'secondary' : 'outline'}
            size="icon"
            aria-expanded={ttsOpen}
            aria-controls={ttsPanelId}
            onClick={() => setTtsOpenForId((prev) => (prev === questionId ? null : questionId))}
            className="shrink-0"
            icon={<SpeechIcon className="size-4" aria-hidden="true" />}
          />
        ) : null}
        {audio.isAudioVerified ? (
          <>
            <ActionIconButton
              label={
                audio.testingState === 'playing'
                  ? 'Hentikan uji audio'
                  : audio.testingState === 'loading'
                    ? 'Memuat audio…'
                    : 'Uji putar audio'
              }
              variant="outline"
              size="icon"
              disabled={audio.testingState === 'loading'}
              onClick={() => void audio.handleTestAudio()}
              className="shrink-0"
              icon={
                audio.testingState === 'loading' ? (
                  <Spinner />
                ) : audio.testingState === 'playing' ? (
                  <SquareIcon className="size-4" aria-hidden="true" />
                ) : (
                  <Volume2Icon className="size-4" aria-hidden="true" />
                )
              }
            />
            <ActionIconButton
              label={audio.generatingSrt ? 'Membuat SRT AI…' : 'Buat teks SRT AI dari audio'}
              variant="outline"
              size="icon"
              disabled={audio.generatingSrt}
              onClick={() => void audio.handleGenerateSrt()}
              className="shrink-0"
              icon={
                audio.generatingSrt ? (
                  <Spinner />
                ) : (
                  <SparklesIcon className="size-4" aria-hidden="true" />
                )
              }
            />
            <ActionIconButton
              label="Buka teks SRT"
              variant="outline"
              size="icon"
              onClick={() => audio.setSrtDialogOpen(true)}
              className="shrink-0"
              icon={<CaptionsIcon className="size-4" aria-hidden="true" />}
            />
            <ActionIconButton
              label="Pratinjau maskot dan bubble chat"
              variant="outline"
              size="icon"
              onClick={audio.openMascotPreview}
              className="shrink-0"
              icon={<EyeIcon className="size-4" aria-hidden="true" />}
            />
          </>
        ) : null}
      </div>
      {audio.testingState === 'playing' ? (
        <div className="mt-1 rounded-lg border border-border/80 bg-[oklch(0.145_0.015_260)] px-3 py-2">
          <AudioWaveform levels={audio.levels} className="h-9" />
        </div>
      ) : null}
      <FieldError errors={audio.displayedError ? [{ message: audio.displayedError }] : undefined} />
      {audio.isAudioVerifying ? (
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Spinner className="size-3" />
          Memverifikasi kesiapan putar audio…
        </p>
      ) : audio.activeStatus ? (
        <p
          className={
            audio.activeStatus.isError
              ? 'text-xs font-medium text-destructive'
              : 'text-xs text-muted-foreground'
          }
        >
          {audio.activeStatus.message}
        </p>
      ) : null}

      {ttsOpen ? (
        <QuestionAudioTtsPanel
          panelId={ttsPanelId}
          questionId={questionId}
          questionPrompt={questionPrompt}
          onClose={() => setTtsOpenForId(null)}
        />
      ) : null}

      {audio.isAudioVerified ? (
        <QuestionMascotPreviewModal
          open={audio.previewOpen}
          onOpenChange={audio.setPreviewOpen}
          audioUrl={audio.trimmed}
          srt={srtValue}
          fallbackPrompt={questionPrompt}
        />
      ) : null}

      {audio.isAudioVerified ? (
        <QuestionSrtDialog
          open={audio.srtDialogOpen}
          onOpenChange={audio.setSrtDialogOpen}
          questionId={questionId}
          srtValue={srtValue}
          plainTranscript={audio.plainTranscript}
          cacheKeyValue={cacheKeyValue}
          hasCues={audio.srtCuesCount > 0}
          generatingSrt={audio.generatingSrt}
          onGenerateSrt={() => void audio.handleGenerateSrt()}
          onSrtChange={onSrtChange}
        />
      ) : null}

      <ConfirmActionDialog
        open={audio.srtPromptOpen}
        onOpenChange={audio.setSrtPromptOpen}
        title="Buat subtitle (SRT) sekarang?"
        description="Jika dibuat, subtitle mengikuti isi audio asli. Jika tidak, tampilan memakai teks pertanyaan."
        cancelLabel="Tidak"
        confirmLabel="Ya, Buat"
        pendingLabel="Membuat..."
        pending={audio.generatingSrt}
        onConfirm={() => {
          audio.setSrtPromptOpen(false);
          void audio.handleGenerateSrt();
        }}
      />

      <ConfirmActionDialog
        open={Boolean(audio.pendingTranscriptSync)}
        onOpenChange={(open) => {
          if (!open) audio.dismissTranscriptSync();
        }}
        title="Ganti teks pertanyaan dengan transkrip audio?"
        description="Transkrip hasil SRT berbeda dengan teks pertanyaan saat ini. Apakah Anda ingin menyamakannya?"
        cancelLabel="Tidak"
        confirmLabel="Ya, Ganti"
        onConfirm={audio.confirmTranscriptSync}
      >
        {audio.pendingTranscriptSync ? (
          <div className="space-y-1.5 rounded-lg border border-border/80 bg-muted/40 p-3 text-xs">
            <p className="font-medium text-foreground">Teks hasil transkrip audio:</p>
            <p className="max-h-36 overflow-y-auto whitespace-pre-wrap text-muted-foreground">
              {audio.pendingTranscriptSync}
            </p>
          </div>
        ) : null}
      </ConfirmActionDialog>
    </Field>
  );
}
