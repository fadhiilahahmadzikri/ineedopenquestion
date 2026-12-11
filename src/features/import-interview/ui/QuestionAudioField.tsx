'use client';

import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react';
import {
  CaptionsIcon,
  EyeIcon,
  InfoIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
} from 'lucide-react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import { parseSrtCues } from '@/shared/lib/stt';
import { AudioElementSpectrum } from '@/shared/lib/voice';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { generateQuestionAudioSrtClient } from '../api/interview.client';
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
  onChange: (nextValue: string) => void;
  onSrtGenerated?: (next: { srt: string; cacheKey?: string }) => void;
  onSrtChange?: (nextSrt: string) => void;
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
  onChange,
  onSrtGenerated,
  onSrtChange,
  error,
  onBlur,
}: QuestionAudioFieldProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const spectrumRef = useRef<AudioElementSpectrum | null>(null);
  const [testingState, setTestingState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [generatingSrt, setGeneratingSrt] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const [levels, setLevels] = useState<number[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [srtDialogOpen, setSrtDialogOpen] = useState(false);
  const [srtPromptOpen, setSrtPromptOpen] = useState(false);
  const [showUrlValidationError, setShowUrlValidationError] = useState(false);
  const [driveTipOpen, setDriveTipOpen] = useState(false);
  const driveTipTimerRef = useRef<number | null>(null);
  const promptTimerRef = useRef<number | null>(null);
  const userEditedRef = useRef(false);
  const pasteValidatedUrlRef = useRef<string | null>(null);
  const lastPromptedUrlRef = useRef<string>(value.trim());
  const srtGeneratedLocallyRef = useRef(false);

  const trimmed = value.trim();
  const urlValidation = useMemo(
    () => (trimmed ? validateQuestionAudioUrl(trimmed) : null),
    [trimmed],
  );
  const hasValidUrl = Boolean(urlValidation?.ok);
  const srtCues = useMemo(() => (srtValue ? parseSrtCues(srtValue) : []), [srtValue]);

  function clearPromptTimer() {
    if (promptTimerRef.current !== null) {
      window.clearTimeout(promptTimerRef.current);
      promptTimerRef.current = null;
    }
  }

  function tryOpenSrtPrompt(candidateUrl: string) {
    if (!candidateUrl || !onSrtGenerated || generatingSrt) return;
    if (srtValue.trim() || srtGeneratedLocallyRef.current) return;
    if (!validateQuestionAudioUrl(candidateUrl).ok) return;
    if (lastPromptedUrlRef.current === candidateUrl) return;
    lastPromptedUrlRef.current = candidateUrl;
    pasteValidatedUrlRef.current = null;
    userEditedRef.current = false;
    setSrtPromptOpen(true);
  }

  useEffect(() => {
    return () => {
      if (driveTipTimerRef.current !== null) {
        window.clearTimeout(driveTipTimerRef.current);
      }
      if (promptTimerRef.current !== null) {
        window.clearTimeout(promptTimerRef.current);
      }
      spectrumRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  function triggerDriveTip() {
    setDriveTipOpen(true);
    if (driveTipTimerRef.current !== null) {
      window.clearTimeout(driveTipTimerRef.current);
    }
    driveTipTimerRef.current = window.setTimeout(() => {
      setDriveTipOpen(false);
      driveTipTimerRef.current = null;
    }, 5500);
  }

  function handleUrlPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = (e.clipboardData?.getData('text') ?? '').trim();
    if (!pasted) return;
    triggerDriveTip();
    const check = validateQuestionAudioUrl(pasted);
    if (!check.ok) {
      setShowUrlValidationError(true);
      return;
    }
    setShowUrlValidationError(false);
    if (pasted !== lastPromptedUrlRef.current) {
      userEditedRef.current = true;
      pasteValidatedUrlRef.current = pasted;
    }
  }

  function stopPreview() {
    spectrumRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setLevels([]);
    setTestingState('idle');
  }

  async function handleTestAudio() {
    if (testingState === 'playing') {
      stopPreview();
      return;
    }

    const trimmed = value.trim();
    const validRes = validateQuestionAudioUrl(trimmed);
    if (!validRes.ok) {
      setTestingState('error');
      setStatusIsError(true);
      setStatusMessage(validRes.error.message);
      return;
    }

    setTestingState('loading');
    setStatusIsError(false);
    setStatusMessage(null);
    const previewUrl = API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(validRes.value);

    try {
      const checkRes = await fetch(previewUrl, {
        headers: { Range: 'bytes=0-1' },
      });
      if (!checkRes.ok && checkRes.status !== 206) {
        let serverMsg = 'Audio tidak dapat diakses dari tautan tersebut.';
        try {
          const payload = (await checkRes.json()) as { error?: { message?: string } };
          if (payload.error?.message) {
            serverMsg = payload.error.message;
          }
        } catch {
          // Ignore non-JSON body on upstream errors.
        }
        setTestingState('error');
        setStatusIsError(true);
        setStatusMessage(serverMsg);
        return;
      }

      const audio = new Audio(previewUrl);
      audioRef.current = audio;

      const spectrum = spectrumRef.current ?? new AudioElementSpectrum();
      spectrumRef.current = spectrum;

      audio.onended = () => {
        spectrum.stop();
        setLevels([]);
        setTestingState('idle');
        setStatusIsError(false);
        setStatusMessage('Audio dapat diputar dengan lancar.');
      };
      audio.onerror = () => {
        spectrum.stop();
        setLevels([]);
        setTestingState('error');
        setStatusIsError(true);
        setStatusMessage('Browser gagal memutar format audio ini.');
      };

      spectrum.start(audio, ({ bars }) => setLevels(bars));
      await audio.play();
      setTestingState('playing');
      setStatusIsError(false);
      setStatusMessage(null);
    } catch {
      spectrumRef.current?.stop();
      setLevels([]);
      setTestingState('error');
      setStatusIsError(true);
      setStatusMessage('Gagal memuat audio. Pastikan izin Google Drive disetel publik.');
    }
  }

  async function handleGenerateSrt() {
    const trimmedUrl = value.trim();
    const validRes = validateQuestionAudioUrl(trimmedUrl);
    if (!validRes.ok) {
      setStatusIsError(true);
      setStatusMessage(validRes.error.message);
      return;
    }

    setGeneratingSrt(true);
    setStatusIsError(false);
    setStatusMessage(null);

    try {
      const res = await generateQuestionAudioSrtClient({
        promptAudioUrl: validRes.value,
        locale,
        promptHint: questionPrompt.trim() || undefined,
        interviewId,
        questionId,
      });
      srtGeneratedLocallyRef.current = true;
      onSrtGenerated?.({ srt: res.srt, cacheKey: res.cacheKey });
      setStatusIsError(false);
      const sourceNote = res.cacheHit ? ' dari cache IR (0 kuota)' : res.model ? ` via ${res.model}` : '';
      const seamNote =
        res.seamWarnings && res.seamWarnings.length > 0
          ? ` Peringatan sambungan: ${res.seamWarnings.join(', ')}.`
          : '';
      setStatusMessage(
        res.savedToDb
          ? `SRT AI siap${sourceNote} dan tersimpan.${seamNote}`
          : `SRT AI siap${sourceNote}. Simpan perubahan wawancara untuk menetapkannya.${seamNote}`,
      );
    } catch (err) {
      setStatusIsError(true);
      setStatusMessage(
        err instanceof ApiHttpError
          ? err.message
          : 'Gagal membuat teks SRT dari audio menggunakan AI.',
      );
    } finally {
      setGeneratingSrt(false);
    }
  }

  const clientValidationError =
    showUrlValidationError && urlValidation && !urlValidation.ok
      ? urlValidation.error.message
      : undefined;
  const displayedError = error ?? clientValidationError;
  const plainTranscript = useMemo(
    () =>
      srtCues
        .map((cue) => cue.text.trim())
        .filter(Boolean)
        .join('\n'),
    [srtCues],
  );

  return (
    <Field data-invalid={Boolean(displayedError)}>
      <div className="flex items-center gap-1.5">
        <FieldLabel htmlFor={`q-audio-${questionId}`}>{label}</FieldLabel>
        <Tooltip open={driveTipOpen} onOpenChange={setDriveTipOpen}>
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
      <div className="flex items-center gap-2">
        <Input
          id={`q-audio-${questionId}`}
          type="url"
          placeholder="Contoh: https://drive.google.com/file/d/.../view"
          value={value}
          aria-invalid={Boolean(displayedError) || undefined}
          onPaste={handleUrlPaste}
          onChange={(e) => {
            if (testingState !== 'idle') stopPreview();
            clearPromptTimer();
            setStatusIsError(false);
            setStatusMessage(null);
            setShowUrlValidationError(false);
            const nextRaw = e.target.value;
            const nextTrimmed = nextRaw.trim();
            if (!nextTrimmed) {
              lastPromptedUrlRef.current = '';
              pasteValidatedUrlRef.current = null;
              userEditedRef.current = false;
            } else {
              userEditedRef.current = true;
              if (pasteValidatedUrlRef.current === nextTrimmed) {
                tryOpenSrtPrompt(nextTrimmed);
              } else if (validateQuestionAudioUrl(nextTrimmed).ok) {
                promptTimerRef.current = window.setTimeout(() => {
                  promptTimerRef.current = null;
                  if (userEditedRef.current) {
                    tryOpenSrtPrompt(nextTrimmed);
                  }
                }, 450);
              }
            }
            srtGeneratedLocallyRef.current = false;
            onChange(nextRaw);
          }}
          onBlur={() => {
            clearPromptTimer();
            if (trimmed && !hasValidUrl) {
              setShowUrlValidationError(true);
            } else if (userEditedRef.current) {
              tryOpenSrtPrompt(trimmed);
            }
            onBlur?.();
          }}
        />
        {hasValidUrl ? (
          <>
            <ActionIconButton
              label={
                testingState === 'playing'
                  ? 'Hentikan uji audio'
                  : testingState === 'loading'
                    ? 'Memuat audio…'
                    : 'Uji putar audio'
              }
              variant="outline"
              size="icon"
              disabled={testingState === 'loading'}
              onClick={() => void handleTestAudio()}
              className="shrink-0"
              icon={
                testingState === 'loading' ? (
                  <Spinner />
                ) : testingState === 'playing' ? (
                  <SquareIcon className="size-4" aria-hidden="true" />
                ) : (
                  <Volume2Icon className="size-4" aria-hidden="true" />
                )
              }
            />
            <ActionIconButton
              label={generatingSrt ? 'Membuat SRT AI…' : 'Buat teks SRT AI dari audio'}
              variant="outline"
              size="icon"
              disabled={generatingSrt}
              onClick={() => void handleGenerateSrt()}
              className="shrink-0"
              icon={
                generatingSrt ? <Spinner /> : <SparklesIcon className="size-4" aria-hidden="true" />
              }
            />
            <ActionIconButton
              label="Buka teks SRT"
              variant="outline"
              size="icon"
              onClick={() => setSrtDialogOpen(true)}
              className="shrink-0"
              icon={<CaptionsIcon className="size-4" aria-hidden="true" />}
            />
            <ActionIconButton
              label="Pratinjau maskot dan bubble chat"
              variant="outline"
              size="icon"
              onClick={() => {
                if (testingState !== 'idle') stopPreview();
                setPreviewOpen(true);
              }}
              className="shrink-0"
              icon={<EyeIcon className="size-4" aria-hidden="true" />}
            />
          </>
        ) : null}
      </div>
      {testingState === 'playing' ? (
        <div className="mt-1 rounded-lg border border-border/80 bg-[oklch(0.145_0.015_260)] px-3 py-2">
          <AudioWaveform levels={levels} className="h-9" />
        </div>
      ) : null}
      <FieldError errors={displayedError ? [{ message: displayedError }] : undefined} />
      {statusMessage ? (
        <p className={statusIsError ? 'text-xs font-medium text-destructive' : 'text-xs text-muted-foreground'}>
          {statusMessage}
        </p>
      ) : null}

      {hasValidUrl ? (
        <QuestionMascotPreviewModal
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          audioUrl={trimmed}
          srt={srtValue}
          fallbackPrompt={questionPrompt}
        />
      ) : null}

      {hasValidUrl ? (
        <QuestionSrtDialog
          open={srtDialogOpen}
          onOpenChange={setSrtDialogOpen}
          questionId={questionId}
          srtValue={srtValue}
          plainTranscript={plainTranscript}
          cacheKeyValue={cacheKeyValue}
          hasCues={srtCues.length > 0}
          generatingSrt={generatingSrt}
          onGenerateSrt={() => void handleGenerateSrt()}
          onSrtChange={onSrtChange}
        />
      ) : null}

      <ConfirmActionDialog
        open={srtPromptOpen}
        onOpenChange={setSrtPromptOpen}
        title="Buat subtitle (SRT) sekarang?"
        description="Jika dibuat, subtitle mengikuti isi audio asli. Jika tidak, tampilan memakai teks pertanyaan."
        cancelLabel="Tidak"
        confirmLabel="Ya, Buat"
        pendingLabel="Membuat..."
        pending={generatingSrt}
        onConfirm={() => {
          setSrtPromptOpen(false);
          void handleGenerateSrt();
        }}
      />
    </Field>
  );
}
