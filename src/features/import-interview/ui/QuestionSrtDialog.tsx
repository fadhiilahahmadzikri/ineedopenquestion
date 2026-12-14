'use client';

import { ChevronDownIcon, DownloadIcon, SparklesIcon } from 'lucide-react';
import { API_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Spinner } from '@/shared/ui/spinner';
import { Textarea } from '@/shared/ui/textarea';

function downloadTextAsFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

interface QuestionSrtDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questionId: string;
  srtValue: string;
  plainTranscript: string;
  cacheKeyValue: string;
  hasCues: boolean;
  generatingSrt: boolean;
  onGenerateSrt: () => void;
  onSrtChange?: (nextSrt: string) => void;
}

export function QuestionSrtDialog({
  open,
  onOpenChange,
  questionId,
  srtValue,
  plainTranscript,
  cacheKeyValue,
  hasCues,
  generatingSrt,
  onGenerateSrt,
  onSrtChange,
}: QuestionSrtDialogProps) {
  const trimmedKey = cacheKeyValue.trim();
  const hasCacheExport = Boolean(trimmedKey);
  const hasDownloadableSrt = hasCacheExport || Boolean(srtValue.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent stacked className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Teks SRT Audio</DialogTitle>
          <DialogDescription>
            Subtitle untuk sinkronisasi mulut dan bubble maskot saat audio diputar.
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
        <DialogFooter className="flex-row flex-wrap items-center justify-between gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={generatingSrt}
            onClick={onGenerateSrt}
          >
            {generatingSrt ? <Spinner className="size-3.5" /> : <SparklesIcon className="size-3.5" />}
            {hasCues ? 'Buat Ulang SRT AI' : 'Buat SRT AI'}
          </Button>
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!hasDownloadableSrt}
                    aria-label="Unduh format teks SRT"
                  />
                }
              >
                <DownloadIcon className="size-3.5" aria-hidden="true" />
                Unduh
                <ChevronDownIcon className="size-3.5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {hasCacheExport ? (
                  (
                    [
                      { fmt: 'srt', label: 'SRT Standar (2x42)', preset: 'standard_subtitle' },
                      { fmt: 'srt', label: 'SRT Bubble Maskot', preset: 'mascot_bubble' },
                      { fmt: 'vtt', label: 'WebVTT (.vtt)', preset: 'standard_subtitle' },
                      { fmt: 'txt', label: 'Teks Polos (.txt)', preset: 'standard_subtitle' },
                      { fmt: 'json', label: 'IR JSON (.json)', preset: 'standard_subtitle' },
                    ] as const
                  ).map((item) => (
                    <DropdownMenuItem
                      key={`${item.fmt}:${item.preset}`}
                      render={
                        <a
                          href={API_ROUTES.ADMIN_GROQ_CACHE_EXPORT(
                            trimmedKey,
                            item.fmt,
                            item.preset,
                          )}
                          download
                        >
                          <DownloadIcon aria-hidden="true" />
                          {item.label}
                        </a>
                      }
                    />
                  ))
                ) : (
                  <>
                    <DropdownMenuItem
                      onClick={() =>
                        downloadTextAsFile(
                          srtValue,
                          `${questionId}.srt`,
                          'application/x-subrip;charset=utf-8',
                        )
                      }
                    >
                      <DownloadIcon aria-hidden="true" />
                      SRT (.srt)
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        downloadTextAsFile(
                          plainTranscript || srtValue,
                          `${questionId}.txt`,
                          'text/plain;charset=utf-8',
                        )
                      }
                    >
                      <DownloadIcon aria-hidden="true" />
                      Teks Polos (.txt)
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
              Tutup
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
