'use client';

import type { FlowchartNodePositions, InterviewDefinition } from '@/entities/interview';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import type { BuilderQuestion, InterviewBuilderDraft } from '../model/builder';
import type { BulkSrtScope } from '../model/bulk-srt-utils';
import type { BulkMediaScope } from '../model/bulk-media-utils';
import type { useBuilderUnsavedGuard } from '../model/use-builder-unsaved-guard';
import type { useBulkQuestionSrt } from '../model/use-bulk-question-srt';
import { BulkMediaOperationDialog } from './BulkMediaOperationDialog';
import { BulkSrtOperationDialog } from './BulkSrtOperationDialog';
import { InterviewFlowchartDialog } from './InterviewFlowchartDialog';
import { JsonDropzoneImporter } from './JsonDropzoneImporter';

interface InterviewBuilderDialogsProps {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  sessionBaselineQuestions?: readonly BuilderQuestion[];
  sessionBaselinePositions?: FlowchartNodePositions;
  isEditingExisting: boolean;
  submitting: boolean;
  unsavedChangesCount: number;
  jsonModalOpen: boolean;
  onJsonModalOpenChange: (open: boolean) => void;
  discardDialogOpen: boolean;
  onDiscardDialogOpenChange: (open: boolean) => void;
  pendingDefinition: InterviewDefinition | null;
  onClearPendingDefinition: () => void;
  flowchartOpen: boolean;
  onFlowchartOpenChange: (open: boolean) => void;
  bulkSrtOpen: boolean;
  bulkSrtInitialScope: BulkSrtScope;
  onBulkSrtOpenChange: (open: boolean) => void;
  bulkMediaOpen: boolean;
  bulkMediaInitialScope: BulkMediaScope;
  onBulkMediaOpenChange: (open: boolean) => void;
  onApplyBulkMediaQuestions: (nextQuestions: BuilderQuestion[]) => void;
  selectedQuestionIds: readonly string[];
  bulkSrt: ReturnType<typeof useBulkQuestionSrt>;
  leaveGuard: ReturnType<typeof useBuilderUnsavedGuard>;
  onLoadJsonToVisual: (def: InterviewDefinition) => void;
  onApplyPartialPatch: (nextDraft: InterviewBuilderDraft) => void;
  onPublishDefinition: (def: InterviewDefinition) => Promise<void>;
  onConfirmDiscardChanges: () => void;
  onApplyFlowchartDraft: (nextDraft: InterviewBuilderDraft) => void;
  getError: (path: string) => string | undefined;
  onTouchField: (path: string) => void;
}

/**
 * Grouped modal dialogs for InterviewBuilderForm to keep form orchestration concise.
 */
export function InterviewBuilderDialogs({
  interviewId,
  draft,
  sessionBaselineQuestions,
  sessionBaselinePositions,
  isEditingExisting,
  submitting,
  unsavedChangesCount,
  jsonModalOpen,
  onJsonModalOpenChange,
  discardDialogOpen,
  onDiscardDialogOpenChange,
  pendingDefinition,
  onClearPendingDefinition,
  flowchartOpen,
  onFlowchartOpenChange,
  bulkSrtOpen,
  bulkSrtInitialScope,
  onBulkSrtOpenChange,
  bulkMediaOpen,
  bulkMediaInitialScope,
  onBulkMediaOpenChange,
  onApplyBulkMediaQuestions,
  selectedQuestionIds,
  bulkSrt,
  leaveGuard,
  onLoadJsonToVisual,
  onApplyPartialPatch,
  onPublishDefinition,
  onConfirmDiscardChanges,
  onApplyFlowchartDraft,
  getError,
  onTouchField,
}: InterviewBuilderDialogsProps) {
  return (
    <>
      <Dialog open={jsonModalOpen} onOpenChange={onJsonModalOpenChange}>
        <DialogContent flush className="max-h-[88vh] sm:max-w-3xl">
          <DialogHeader className="border-b border-border/60 px-5 py-4 pr-12">
            <DialogTitle className="text-base">Impor &amp; Patch Massal</DialogTitle>
            <DialogDescription>
              Unggah file .json atau .puml penuh, unduh template, atau ekspor/terapkan patch
              massal per field.
            </DialogDescription>
          </DialogHeader>

          <JsonDropzoneImporter
            embedded
            currentDraft={draft}
            submitting={submitting}
            onLoadToVisual={onLoadJsonToVisual}
            onApplyPartialPatch={onApplyPartialPatch}
            onDismiss={() => onJsonModalOpenChange(false)}
          />
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={discardDialogOpen}
        onOpenChange={onDiscardDialogOpenChange}
        title="Batalkan semua perubahan?"
        description={`Sebanyak ${unsavedChangesCount} perubahan belum disimpan akan dikembalikan ke kondisi tersimpan terakhir.`}
        confirmLabel="Ya, Batalkan"
        variant="destructive"
        onConfirm={onConfirmDiscardChanges}
      />

      <ConfirmActionDialog
        open={pendingDefinition !== null}
        onOpenChange={(open) => {
          if (!open) onClearPendingDefinition();
        }}
        title={isEditingExisting ? 'Simpan perubahan?' : 'Terbitkan wawancara?'}
        description={
          pendingDefinition
            ? isEditingExisting
              ? `Perubahan pada "${pendingDefinition.title}" akan langsung berlaku di tautan /i/${pendingDefinition.slug}.`
              : `Wawancara "${pendingDefinition.title}" dengan ${pendingDefinition.questions.filter((q) => q.type !== 'end' && !q.disabled).length} pertanyaan aktif akan diterbitkan ke /i/${pendingDefinition.slug}.`
            : undefined
        }
        confirmLabel={isEditingExisting ? 'Simpan' : 'Terbitkan'}
        pendingLabel="Menyimpan..."
        pending={submitting}
        onConfirm={async () => {
          if (pendingDefinition) {
            await onPublishDefinition(pendingDefinition);
          }
        }}
      />

      <InterviewFlowchartDialog
        open={flowchartOpen}
        onOpenChange={onFlowchartOpenChange}
        interviewId={interviewId}
        draft={draft}
        sessionBaselineQuestions={sessionBaselineQuestions}
        sessionBaselinePositions={sessionBaselinePositions}
        onApplyDraft={onApplyFlowchartDraft}
        getError={getError}
        onTouchField={onTouchField}
      />

      <BulkSrtOperationDialog
        open={bulkSrtOpen}
        initialScope={bulkSrtInitialScope}
        onOpenChange={onBulkSrtOpenChange}
        questions={draft.questions}
        audioQuestions={bulkSrt.audioQuestions}
        missingSrtCount={bulkSrt.missingSrtCount}
        selectedQuestionIds={selectedQuestionIds}
        bulkRunning={bulkSrt.bulkRunning}
        bulkProgress={bulkSrt.bulkProgress}
        rateLimitWait={bulkSrt.rateLimitWait}
        stoppedResult={bulkSrt.stoppedResult}
        smartScanLoading={bulkSrt.smartScanLoading}
        smartScanError={bulkSrt.smartScanError}
        smartScanResults={bulkSrt.smartScanResults}
        onScanSmart={bulkSrt.scanSmartChanges}
        onStartBulkSrt={bulkSrt.runBulkSrt}
        onCancelBulkSrt={bulkSrt.cancelBulkSrt}
      />

      {bulkMediaOpen ? (
        <BulkMediaOperationDialog
          open={bulkMediaOpen}
          initialScope={bulkMediaInitialScope}
          onOpenChange={onBulkMediaOpenChange}
          questions={draft.questions}
          selectedQuestionIds={selectedQuestionIds}
          onApplyQuestions={onApplyBulkMediaQuestions}
        />
      ) : null}

      <AlertDialog
        open={leaveGuard.leavePromptOpen}
        onOpenChange={(nextOpen) => {
          if (!leaveGuard.savingBeforeLeave) {
            leaveGuard.setLeavePromptOpen(nextOpen);
          }
        }}
      >
        <AlertDialogContent stacked>
          <AlertDialogHeader>
            <AlertDialogTitle>Simpan perubahan sekarang?</AlertDialogTitle>
            <AlertDialogDescription>
              Terdapat {unsavedChangesCount} perubahan yang belum disimpan di halaman Sesuaikan
              Wawancara. Simpan sekarang sebelum meninggalkan atau memuat ulang halaman?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-wrap gap-2">
            <AlertDialogCancel
              disabled={leaveGuard.savingBeforeLeave}
              onClick={leaveGuard.cancelLeavePrompt}
              className="min-h-11"
            >
              Tetap di Halaman Ini
            </AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              disabled={leaveGuard.savingBeforeLeave}
              onClick={leaveGuard.confirmLeaveWithoutSaving}
              className="min-h-11 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              Tinggalkan Tanpa Simpan
            </Button>
            <Button
              type="button"
              disabled={leaveGuard.savingBeforeLeave}
              onClick={() => void leaveGuard.confirmSaveAndContinue()}
              className="min-h-11 gap-2"
            >
              {leaveGuard.savingBeforeLeave ? <Spinner className="size-4" /> : null}
              {leaveGuard.savingBeforeLeave ? 'Menyimpan...' : 'Simpan Sekarang'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
