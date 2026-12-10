'use client';

import type { InterviewDefinition } from '@/entities/interview';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type { InterviewBuilderDraft } from '../model/builder';
import { InterviewFlowchartDialog } from './InterviewFlowchartDialog';
import { JsonDropzoneImporter } from './JsonDropzoneImporter';

interface InterviewBuilderDialogsProps {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  initialJsonString: string;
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
  onLoadJsonToVisual: (def: InterviewDefinition) => void;
  onApplyPartialPatch: (nextDraft: InterviewBuilderDraft) => void;
  onPublishDefinition: (def: InterviewDefinition) => Promise<void>;
  onConfirmDiscardChanges: () => void;
  onApplyFlowchartDraft: (nextDraft: InterviewBuilderDraft) => void;
  onRequestPublishJson: (def: InterviewDefinition) => void;
  getError: (path: string) => string | undefined;
  onTouchField: (path: string) => void;
}

/**
 * Grouped modal dialogs for InterviewBuilderForm to keep form orchestration concise.
 */
export function InterviewBuilderDialogs({
  interviewId,
  draft,
  initialJsonString,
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
  onLoadJsonToVisual,
  onApplyPartialPatch,
  onPublishDefinition,
  onConfirmDiscardChanges,
  onApplyFlowchartDraft,
  onRequestPublishJson,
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

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <JsonDropzoneImporter
              embedded
              initialJson={initialJsonString}
              currentDraft={draft}
              submitting={submitting}
              onLoadToVisual={onLoadJsonToVisual}
              onApplyPartialPatch={onApplyPartialPatch}
              onPublishJson={async (def) => {
                onRequestPublishJson(def);
              }}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onJsonModalOpenChange(false)}
            >
              Tutup
            </Button>
          </DialogFooter>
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
        onApplyDraft={onApplyFlowchartDraft}
        getError={getError}
        onTouchField={onTouchField}
      />
    </>
  );
}
