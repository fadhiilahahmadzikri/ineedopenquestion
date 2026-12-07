'use client';

import { useEffect, useRef, useState } from 'react';
import { SquareIcon, Volume2Icon } from 'lucide-react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { API_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';

interface QuestionAudioFieldProps {
  questionId: string;
  value: string;
  onChange: (nextValue: string) => void;
}

export function QuestionAudioField({ questionId, value, onChange }: QuestionAudioFieldProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [testingState, setTestingState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  function stopPreview() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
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
          // Ignore non-JSON body on unexpected upstream failures.
        }
        setTestingState('error');
        setStatusMessage(serverMsg);
        return;
      }

      const audio = new Audio(previewUrl);
      audioRef.current = audio;
      audio.onended = () => {
        setTestingState('idle');
        setStatusMessage('Audio dapat diputar dengan lancar.');
      };
      audio.onerror = () => {
        setTestingState('error');
        setStatusMessage('Browser gagal memutar format audio ini.');
      };
      await audio.play();
      setTestingState('playing');
      setStatusMessage('Memutar pratinjau audio...');
    } catch {
      setTestingState('error');
      setStatusMessage('Gagal memuat audio. Pastikan izin Google Drive disetel publik.');
    }
  }

  const trimmed = value.trim();

  return (
    <Field>
      <FieldLabel htmlFor={`q-audio-${questionId}`}>
        Audio Suara Pertanyaan (opsional, Google Drive / URL HTTPS)
      </FieldLabel>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={`q-audio-${questionId}`}
          type="url"
          placeholder="https://drive.google.com/file/d/.../view"
          value={value}
          onChange={(e) => {
            if (testingState !== 'idle') stopPreview();
            setStatusMessage(null);
            onChange(e.target.value);
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={!trimmed || testingState === 'loading'}
          onClick={() => void handleTestAudio()}
          className="shrink-0 sm:min-w-28"
        >
          {testingState === 'loading' ? (
            <Spinner data-icon="inline-start" />
          ) : testingState === 'playing' ? (
            <SquareIcon data-icon="inline-start" aria-hidden="true" />
          ) : (
            <Volume2Icon data-icon="inline-start" aria-hidden="true" />
          )}
          {testingState === 'playing' ? 'Hentikan' : 'Uji Putar'}
        </Button>
      </div>
      <FieldDescription>
        Jika memakai Google Drive, setel akses berbagi ke &ldquo;Siapa saja yang memiliki link&rdquo;. File tetap di penyimpanan eksternal.
      </FieldDescription>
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
