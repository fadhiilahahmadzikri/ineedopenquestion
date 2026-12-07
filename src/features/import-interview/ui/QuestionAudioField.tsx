'use client';

import { useEffect, useRef, useState } from 'react';
import { SquareIcon, Volume2Icon } from 'lucide-react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { API_ROUTES } from '@/shared/config';
import { AudioElementSpectrum } from '@/shared/lib/voice';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';

interface QuestionAudioFieldProps {
  questionId: string;
  value: string;
  onChange: (nextValue: string) => void;
  error?: string;
  onBlur?: () => void;
}

export function QuestionAudioField({
  questionId,
  value,
  onChange,
  error,
  onBlur,
}: QuestionAudioFieldProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const spectrumRef = useRef<AudioElementSpectrum | null>(null);
  const [testingState, setTestingState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>([]);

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
      setStatusMessage(validRes.error.message);
      return;
    }

    setTestingState('loading');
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
        setStatusMessage('Audio dapat diputar dengan lancar.');
      };
      audio.onerror = () => {
        spectrum.stop();
        setLevels([]);
        setTestingState('error');
        setStatusMessage('Browser gagal memutar format audio ini.');
      };

      spectrum.start(audio, ({ bars }) => setLevels(bars));
      await audio.play();
      setTestingState('playing');
      setStatusMessage(null);
    } catch {
      spectrumRef.current?.stop();
      setLevels([]);
      setTestingState('error');
      setStatusMessage('Gagal memuat audio. Pastikan izin Google Drive disetel publik.');
    }
  }

  const trimmed = value.trim();

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={`q-audio-${questionId}`}>
        Audio Suara Pertanyaan (opsional, Google Drive / URL HTTPS)
      </FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          id={`q-audio-${questionId}`}
          type="url"
          placeholder="https://drive.google.com/file/d/.../view"
          value={value}
          aria-invalid={Boolean(error) || undefined}
          onChange={(e) => {
            if (testingState !== 'idle') stopPreview();
            setStatusMessage(null);
            onChange(e.target.value);
          }}
          onBlur={onBlur}
        />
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
          disabled={!trimmed || testingState === 'loading'}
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
        <p
          className={
            testingState === 'error'
              ? 'text-xs font-medium text-destructive'
              : 'text-xs text-muted-foreground'
          }
        >
          {statusMessage}
        </p>
      ) : null}
    </Field>
  );
}
