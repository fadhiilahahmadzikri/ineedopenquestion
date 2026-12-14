'use client';

import { useState } from 'react';
import { CaptionsIcon, CheckIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { analyzeTranscriptPromptState } from '../model/question-transcript-sync';

interface QuestionPromptSyncOfferProps {
  prompt: string;
  audioUrl?: string;
  srt?: string;
  dialogTitle?: string;
  currentFieldTitle?: string;
  onApplyTranscript: (nextPrompt: string) => void;
  onKeepManual?: () => void;
}

/**
 * Label-opposite inline offer button letting users compare the current prompt text
 * against the verified audio SRT transcript and either adopt the audio transcript or keep manual copy.
 */
export function QuestionPromptSyncOffer({
  prompt,
  audioUrl,
  srt,
  dialogTitle = 'Sinkronkan teks pertanyaan dari transkrip audio?',
  currentFieldTitle = 'Teks pertanyaan saat ini',
  onApplyTranscript,
  onKeepManual,
}: QuestionPromptSyncOfferProps) {
  const [open, setOpen] = useState(false);

  const hasAudio = Boolean(audioUrl?.trim());
  const { plainTranscript, hasTranscript, isDifferent } = analyzeTranscriptPromptState({
    prompt,
    srt: hasAudio ? srt : '',
  });

  if (!hasTranscript) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant={isDifferent ? 'outline' : 'ghost'}
        size="xs"
        onClick={() => setOpen(true)}
        className={
          isDifferent
            ? 'shrink-0 gap-1.5'
            : 'shrink-0 gap-1.5 text-muted-foreground hover:text-foreground'
        }
      >
        {isDifferent ? (
          <CaptionsIcon className="size-3.5" aria-hidden="true" />
        ) : (
          <CheckIcon className="size-3.5" aria-hidden="true" />
        )}
        <span>{isDifferent ? 'Ambil dari transkrip audio' : 'Sesuai transkrip'}</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent stacked flush className="sm:max-w-lg" cardClassName="bg-background/95">
          <DialogHeader className="border-b border-border/60 bg-card px-4 py-3.5 pr-12 sm:px-5">
            <DialogTitle className="text-base">{dialogTitle}</DialogTitle>
            <DialogDescription>
              Pilih mengambil transkrip hasil SRT audio agar selaras dengan suara, atau tetap
              memakai teks yang diketik manual.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 p-4 text-xs sm:p-5">
            <div className="space-y-1.5 rounded-lg border border-border/75 bg-muted/30 p-3">
              <p className="font-medium text-foreground">{currentFieldTitle}</p>
              <p className="max-h-28 overflow-y-auto whitespace-pre-wrap text-muted-foreground">
                {prompt.trim() || '(Belum diisi)'}
              </p>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border/80 bg-card p-3">
              <p className="font-medium text-foreground">Transkrip dari audio (SRT)</p>
              <p className="max-h-36 overflow-y-auto whitespace-pre-wrap text-muted-foreground">
                {plainTranscript}
              </p>
            </div>
          </div>

          <DialogFooter className="flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpen(false);
                onKeepManual?.();
              }}
            >
              Pertahankan / Input Manual
            </Button>
            {isDifferent ? (
              <Button
                type="button"
                onClick={() => {
                  onApplyTranscript(plainTranscript);
                  setOpen(false);
                }}
              >
                Ganti dengan Transkrip Audio
              </Button>
            ) : (
              <Button type="button" onClick={() => setOpen(false)}>
                Tutup
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
