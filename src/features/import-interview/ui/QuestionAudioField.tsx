'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CaptionsIcon,
  DownloadIcon,
  EyeIcon,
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
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { Textarea } from '@/shared/ui/textarea';
import { generateQuestionAudioSrtClient } from '../api/interview.client';
import { QuestionMascotPreviewModal } from './QuestionMascotPreviewModal';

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

  const srtCues = useMemo(() => (srtValue ? parseSrtCues(srtValue) : []), [srtValue]);

  useEffect(() => {
    return () => {
      spectrumRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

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
      onSrtGenerated?.({ srt: res.srt, cacheKey: res.cacheKey });
      setStatusIsError(false);
      const sourceNote = res.cacheHit ? ' dari cache IR (0 kuota)' : res.model ? ` via ${res.model}` : '';
      const seamNote =
        res.seamWarnings && res.seamWarnings.length > 0
          ? ` Peringatan sambungan: ${res.seamWarnings.join(', ')}.`
          : '';
      setStatusMessage(
        res.savedToDb
          ? `SRT AI siap${sourceNote} (${res.cueCount} baris waktu) dan tersimpan.${seamNote}`
          : `SRT AI siap${sourceNote} (${res.cueCount} baris waktu). Simpan perubahan wawancara untuk menetapkannya.${seamNote}`,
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

  const trimmed = value.trim();

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={`q-audio-${questionId}`}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          id={`q-audio-${questionId}`}
          type="url"
          placeholder="https://drive.google.com/file/d/.../view"
          value={value}
          aria-invalid={Boolean(error) || undefined}
          onChange={(e) => {
            if (testingState !== 'idle') stopPreview();
            setStatusIsError(false);
            setStatusMessage(null);
            onChange(e.target.value);
          }}
          onBlur={onBlur}
        />
        {trimmed ? (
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
        <div className="mt-1 rounded-lg border border-border bg-[#0b101b] px-3 py-2">
          <AudioWaveform levels={levels} className="h-9" />
        </div>
      ) : null}
      <FieldDescription>
        Jika memakai Google Drive, setel akses berbagi ke &ldquo;Siapa saja yang memiliki link&rdquo;.
      </FieldDescription>
      <FieldError errors={error ? [{ message: error }] : undefined} />
      {statusMessage ? (
        <p className={statusIsError ? 'text-xs font-medium text-destructive' : 'text-xs text-muted-foreground'}>
          {statusMessage}
        </p>
      ) : trimmed && srtCues.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Teks SRT aktif ({srtCues.length} baris waktu).
        </p>
      ) : null}

      {trimmed && cacheKeyValue.trim() ? (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <DownloadIcon className="size-3.5" aria-hidden="true" />
            Ekspor IR (0 kuota):
          </span>
          {(
            [
              { fmt: 'srt', label: 'SRT 2x42', preset: 'standard_subtitle' },
              { fmt: 'vtt', label: 'VTT', preset: 'standard_subtitle' },
              { fmt: 'txt', label: 'TXT', preset: 'standard_subtitle' },
              { fmt: 'json', label: 'IR JSON', preset: 'standard_subtitle' },
            ] as const
          ).map((item) => (
            <a
              key={item.fmt}
              href={API_ROUTES.ADMIN_GROQ_CACHE_EXPORT(
                cacheKeyValue.trim(),
                item.fmt,
                item.preset,
              )}
              download
              className="underline underline-offset-2 hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </div>
      ) : null}

      {trimmed ? (
        <QuestionMascotPreviewModal
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          audioUrl={trimmed}
          srt={srtValue}
          fallbackPrompt={questionPrompt}
        />
      ) : null}

      {trimmed ? (
        <Dialog open={srtDialogOpen} onOpenChange={setSrtDialogOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Teks SRT Audio ({srtCues.length} baris)</DialogTitle>
              <DialogDescription>
                Teks subtitle yang mengatur sinkronisasi mulut dan bubble maskot saat audio diputar.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              rows={8}
              value={srtValue}
              readOnly={!onSrtChange}
              placeholder="Belum ada teks SRT. Klik Buat SRT AI untuk menghasilkan otomatis dari audio."
              onChange={(e) => onSrtChange?.(e.target.value)}
              className="font-mono text-xs"
              aria-label="Konten teks SRT audio"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={generatingSrt}
                onClick={() => void handleGenerateSrt()}
              >
                {generatingSrt ? <Spinner className="size-3.5" /> : <SparklesIcon className="size-3.5" />}
                {srtCues.length > 0 ? 'Buat Ulang SRT AI' : 'Buat SRT AI'}
              </Button>
              <Button type="button" size="sm" onClick={() => setSrtDialogOpen(false)}>
                Tutup
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </Field>
  );
}
