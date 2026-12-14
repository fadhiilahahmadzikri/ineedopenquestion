'use client';

import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import type { PendingDriveAudioReplaceDecision } from '../model/use-question-audio-drive-upload';
import { QuestionMascotPreviewModal } from './QuestionMascotPreviewModal';
import { QuestionSrtDialog } from './QuestionSrtDialog';

interface QuestionAudioFieldDialogsProps {
  questionId: string;
  questionPrompt: string;
  trimmedUrl: string;
  srtValue: string;
  cacheKeyValue: string;
  isAudioVerified: boolean;
  previewOpen: boolean;
  setPreviewOpen: (open: boolean) => void;
  srtDialogOpen: boolean;
  setSrtDialogOpen: (open: boolean) => void;
  plainTranscript: string;
  srtCuesCount: number;
  generatingSrt: boolean;
  onGenerateSrt: () => void;
  onSrtChange?: (nextSrt: string) => void;
  pendingReplaceDecision: PendingDriveAudioReplaceDecision | null;
  onConfirmDriveReplace: () => void;
  onKeepExistingAndLeaveInDrive: () => void;
  srtPromptOpen: boolean;
  setSrtPromptOpen: (open: boolean) => void;
  pendingTranscriptSync: string | null;
  onConfirmTranscriptSync: () => void;
  onDismissTranscriptSync: () => void;
}

/**
 * Cohesive overlay bundle for QuestionAudioField: mascot preview, SRT dialog,
 * Google Drive URL replacement guard AlertDialog, and transcript sync confirmations.
 */
export function QuestionAudioFieldDialogs({
  questionId,
  questionPrompt,
  trimmedUrl,
  srtValue,
  cacheKeyValue,
  isAudioVerified,
  previewOpen,
  setPreviewOpen,
  srtDialogOpen,
  setSrtDialogOpen,
  plainTranscript,
  srtCuesCount,
  generatingSrt,
  onGenerateSrt,
  onSrtChange,
  pendingReplaceDecision,
  onConfirmDriveReplace,
  onKeepExistingAndLeaveInDrive,
  srtPromptOpen,
  setSrtPromptOpen,
  pendingTranscriptSync,
  onConfirmTranscriptSync,
  onDismissTranscriptSync,
}: QuestionAudioFieldDialogsProps) {
  return (
    <>
      {isAudioVerified ? (
        <QuestionMascotPreviewModal
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          audioUrl={trimmedUrl}
          srt={srtValue}
          fallbackPrompt={questionPrompt}
        />
      ) : null}

      {isAudioVerified ? (
        <QuestionSrtDialog
          open={srtDialogOpen}
          onOpenChange={setSrtDialogOpen}
          questionId={questionId}
          srtValue={srtValue}
          plainTranscript={plainTranscript}
          cacheKeyValue={cacheKeyValue}
          hasCues={srtCuesCount > 0}
          generatingSrt={generatingSrt}
          onGenerateSrt={onGenerateSrt}
          onSrtChange={onSrtChange}
        />
      ) : null}

      <ConfirmActionDialog
        open={Boolean(pendingReplaceDecision)}
        stacked
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onKeepExistingAndLeaveInDrive();
        }}
        title="Ganti audio pertanyaan yang sekarang?"
        description={
          pendingReplaceDecision
            ? `Audio "${pendingReplaceDecision.fileName}" sudah tersimpan di folder Google Drive "${pendingReplaceDecision.folderName}". Pertanyaan ini sudah memiliki tautan audio sebelumnya.`
            : undefined
        }
        cancelLabel="Biarkan di Drive Saja"
        confirmLabel="Ya, Ganti Audio"
        onConfirm={onConfirmDriveReplace}
      />

      <ConfirmActionDialog
        open={srtPromptOpen}
        stacked
        onOpenChange={setSrtPromptOpen}
        title="Buat subtitle (SRT) sekarang?"
        description="Jika dibuat, subtitle mengikuti isi audio asli. Jika tidak, tampilan memakai teks pertanyaan."
        cancelLabel="Tidak"
        confirmLabel="Ya, Buat"
        pendingLabel="Membuat..."
        pending={generatingSrt}
        onConfirm={() => {
          setSrtPromptOpen(false);
          onGenerateSrt();
        }}
      />

      <ConfirmActionDialog
        open={Boolean(pendingTranscriptSync)}
        stacked
        onOpenChange={(open) => {
          if (!open) onDismissTranscriptSync();
        }}
        title="Ganti teks pertanyaan dengan transkrip audio?"
        description="Transkrip hasil SRT berbeda dengan teks pertanyaan saat ini. Apakah Anda ingin menyamakannya?"
        cancelLabel="Tidak"
        confirmLabel="Ya, Ganti"
        onConfirm={onConfirmTranscriptSync}
      >
        {pendingTranscriptSync ? (
          <div className="space-y-1.5 rounded-lg bg-muted/40 p-3 text-xs">
            <p className="font-medium text-foreground">Teks hasil transkrip audio:</p>
            <p className="max-h-36 overflow-y-auto whitespace-pre-wrap text-muted-foreground">
              {pendingTranscriptSync}
            </p>
          </div>
        ) : null}
      </ConfirmActionDialog>
    </>
  );
}
