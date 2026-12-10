'use client';

import { ArrowLeftRightIcon, XIcon } from 'lucide-react';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  formatQuestionTargetLabel,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from '../model/builder';
import { FlowchartPumlDialog } from './FlowchartPumlDialog';
import { FlowchartNodeDrawer } from './FlowchartNodeDrawer';
import { QuestionEditorDialog } from './QuestionEditorDialog';

import type { SwapMenuState } from '../model/flowchart-workspace-decorations';
import type { CreateVisualNodeInput } from '../model/flowchart-workspace-actions';

export function FlowchartSwapContextMenu({
  swapMenu,
  onConfirmSwap,
  onDismiss,
}: {
  swapMenu: SwapMenuState | null;
  onConfirmSwap: () => void;
  onDismiss: () => void;
}) {
  if (!swapMenu) return null;

  return (
    <div
      role="menu"
      aria-label="Menu tukar urutan pertanyaan"
      style={{ left: swapMenu.x, top: swapMenu.y }}
      className="absolute z-30 w-56 rounded-xl bg-popover p-1.5 text-popover-foreground shadow-lg ring-1 ring-border/90"
    >
      <p className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
        Switch Question
      </p>
      <button
        type="button"
        role="menuitem"
        autoFocus
        onClick={onConfirmSwap}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
      >
        <ArrowLeftRightIcon className="size-3.5 text-sky-400" aria-hidden="true" />
        Tukar urutan #{swapMenu.sourceOrder} &amp; #{swapMenu.targetOrder}
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={onDismiss}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:bg-accent focus-visible:outline-none"
      >
        <XIcon className="size-3.5" aria-hidden="true" />
        Batal
      </button>
    </div>
  );
}

interface FlowchartSubdialogsProps {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  pendingEdgeDescription: string | null;
  onDismissEdgeConfirm: () => void;
  onConfirmEdgeChange: () => void;
  deleteQuestion: BuilderQuestion | null;
  deleteIndex: number;
  onDismissDelete: () => void;
  onExecuteDelete: (withBackup: boolean) => void;
  editingQuestion: BuilderQuestion | null;
  editingIndex: number;
  onDismissEdit: () => void;
  onPatchEditingQuestion: (patch: Partial<BuilderQuestion>) => void;
  pumlOpen: boolean;
  onPumlOpenChange: (open: boolean) => void;
  onApplyPumlDraft: (nextDraft: InterviewBuilderDraft) => void;
  nodeCreatorOpen: boolean;
  onNodeCreatorOpenChange: (open: boolean) => void;
  onCreateVisualNode: (input: CreateVisualNodeInput) => void;
  newWorkspaceConfirmOpen: boolean;
  onNewWorkspaceConfirmOpenChange: (open: boolean) => void;
  onConfirmNewWorkspace: () => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Secondary confirmation, node editor, and PlantUML dialogs hosted inside Mode Flowchart.
 */
export function FlowchartSubdialogs({
  interviewId,
  draft,
  pendingEdgeDescription,
  onDismissEdgeConfirm,
  onConfirmEdgeChange,
  deleteQuestion,
  deleteIndex,
  onDismissDelete,
  onExecuteDelete,
  editingQuestion,
  editingIndex,
  onDismissEdit,
  onPatchEditingQuestion,
  pumlOpen,
  onPumlOpenChange,
  onApplyPumlDraft,
  nodeCreatorOpen,
  onNodeCreatorOpenChange,
  onCreateVisualNode,
  newWorkspaceConfirmOpen,
  onNewWorkspaceConfirmOpenChange,
  onConfirmNewWorkspace,
  getError,
  onTouchField,
}: FlowchartSubdialogsProps) {
  return (
    <>
      <ConfirmActionDialog
        open={pendingEdgeDescription !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onDismissEdgeConfirm();
        }}
        title="Ubah alur pertanyaan?"
        description={pendingEdgeDescription ?? undefined}
        confirmLabel="Ya, Ubah Alur"
        onConfirm={onConfirmEdgeChange}
      />

      <ConfirmActionDialog
        open={deleteQuestion !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onDismissDelete();
        }}
        title="Hapus pertanyaan ini?"
        description={
          deleteQuestion
            ? `Pertanyaan "${deleteQuestion.prompt.trim() || `#${deleteIndex + 1}`}" akan dihapus dan alur pertanyaan di sekitarnya otomatis disesuaikan.`
            : undefined
        }
        confirmLabel="Hapus"
        variant="destructive"
        backupAction={{
          label: 'Backup & Hapus',
          onConfirmWithBackup: () => onExecuteDelete(true),
        }}
        onConfirm={() => onExecuteDelete(false)}
      />

      <QuestionEditorDialog
        key={editingQuestion?.id ?? 'flowchart-editor-closed'}
        open={editingQuestion !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onDismissEdit();
        }}
        interviewId={interviewId}
        locale={draft.locale}
        question={editingQuestion}
        index={editingIndex}
        questions={draft.questions}
        targetLabel={(targetId) => formatQuestionTargetLabel(draft.questions, targetId)}
        onPatch={onPatchEditingQuestion}
        getError={getError}
        onTouchField={onTouchField}
      />

      <FlowchartPumlDialog
        open={pumlOpen}
        onOpenChange={onPumlOpenChange}
        draft={draft}
        onApplyReconciledDraft={onApplyPumlDraft}
      />

      <FlowchartNodeDrawer
        open={nodeCreatorOpen}
        onOpenChange={onNodeCreatorOpenChange}
        interviewId={interviewId}
        locale={draft.locale}
        existingQuestions={draft.questions}
        onCreateNode={onCreateVisualNode}
      />

      <ConfirmActionDialog
        open={newWorkspaceConfirmOpen}
        onOpenChange={onNewWorkspaceConfirmOpenChange}
        title="Buat workspace flowchart baru?"
        description="Semua pertanyaan di kanvas saat ini akan diganti dengan susunan awal yang bersih untuk mulai menyusun alur baru secara visual."
        confirmLabel="Buat Workspace Baru"
        variant="destructive"
        onConfirm={onConfirmNewWorkspace}
      />
    </>
  );
}
