'use client';

import { ArchivePlatformLogo } from '@/shared/ui/archive-platform-logo';
import { Button } from '@/shared/ui/button';
import { GranularProcessingIndicator } from '@/shared/ui/granular-indicator';

interface QuestionAudioDriveStatusStripProps {
  isUploading: boolean;
  isConsentRequired: boolean;
  hasError: boolean;
  isReconnect: boolean;
  statusMessage: string | null;
  pendingFilename: string | null;
  fallbackConsentUrl: string | null;
  onOpenConsent: () => void;
  onCancelUpload: () => void;
  onDismiss: () => void;
}

/**
 * Live background-tasking & OAuth consent strip for direct Google Drive question-audio uploads.
 * Releases the inner pill wrapper (`shelter="none"`) and pairs the round 37-LED `emerald-aurora`
 * pixel contour (`matrixShape="round"`) with a right-edge ambient emerald shader to distinguish
 * Drive cloud sync from sky-blue browser audio playback.
 */
export function QuestionAudioDriveStatusStrip({
  isUploading,
  isConsentRequired,
  hasError,
  isReconnect,
  statusMessage,
  pendingFilename,
  fallbackConsentUrl,
  onOpenConsent,
  onCancelUpload,
  onDismiss,
}: QuestionAudioDriveStatusStripProps) {
  if (isUploading) {
    const activeLabel = statusMessage ?? 'Mengunggah audio ke Google Drive...';
    return (
      <div
        data-slot="question-drive-upload-progress"
        data-shader-corner="right"
        className="relative mt-2 flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-xl border border-emerald-500/25 bg-[oklch(0.14_0.014_168)] px-3 py-2 text-zinc-100 shadow-xs"
        style={{
          backgroundImage:
            'radial-gradient(68% 155% at 100% 50%, rgba(16, 185, 129, 0.24) 0%, rgba(52, 211, 153, 0.08) 46%, transparent 78%)',
        }}
      >
        <div className="relative z-10 min-w-0 flex-1">
          <GranularProcessingIndicator
            variant="emerald-aurora"
            matrixShape="round"
            shelter="none"
            surfaceTone="dark"
            size="sm"
            messages={activeLabel}
            ariaLabel={activeLabel}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onCancelUpload}
          className="relative z-10 shrink-0 text-zinc-200 hover:bg-white/10 hover:text-white max-md:h-11 max-md:px-3"
        >
          Batalkan
        </Button>
      </div>
    );
  }

  if (isConsentRequired) {
    return (
      <div
        data-slot="question-drive-consent-prompt"
        role="status"
        className="relative mt-2 overflow-hidden rounded-xl border border-border/80 bg-surface-tray p-3"
        style={{
          backgroundImage:
            'radial-gradient(62% 145% at 100% 50%, rgba(16, 185, 129, 0.14) 0%, rgba(16, 185, 129, 0.04) 48%, transparent 78%)',
        }}
      >
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <ArchivePlatformLogo platform="google_drive" size="sm" className="mt-0.5 shrink-0" />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-foreground">
                {isReconnect
                  ? 'Izin Google Drive perlu diperbarui'
                  : 'Google Drive belum terhubung'}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {pendingFilename
                  ? `File "${pendingFilename}" siap diunggah otomatis ke folder default "wawancara" setelah otorisasi selesai.`
                  : 'Berikan izin Google Drive agar audio otomatis tersimpan ke folder default "wawancara" dengan link bagikan publik.'}
              </p>
              {fallbackConsentUrl ? (
                <a
                  href={fallbackConsentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block pt-1 text-xs font-medium text-primary underline underline-offset-3 hover:opacity-85"
                >
                  Buka layar izin Google secara manual
                </a>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="default"
              size="xs"
              onClick={onOpenConsent}
              className="max-md:h-11 max-md:px-3"
            >
              {isReconnect ? 'Hubungkan Ulang Google' : 'Hubungkan Google Drive'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onDismiss}
              className="max-md:h-11 max-md:px-3"
            >
              Tutup
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (hasError && statusMessage) {
    return (
      <div
        data-slot="question-drive-upload-error"
        role="alert"
        className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive"
      >
        <span className="min-w-0 flex-1 leading-relaxed">{statusMessage}</span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onDismiss}
          className="shrink-0 text-destructive hover:bg-destructive/15 max-md:h-11 max-md:px-3"
        >
          Tutup
        </Button>
      </div>
    );
  }

  return null;
}
