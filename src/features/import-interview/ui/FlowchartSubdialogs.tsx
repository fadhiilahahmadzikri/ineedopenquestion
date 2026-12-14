'use client';

import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  formatQuestionTargetLabel,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from '../model/builder';
import type { CreateVisualNodeInput } from '../model/flowchart-workspace-actions';
import { FlowchartNodeDrawer } from './FlowchartNodeDrawer';
import { FlowchartPumlDialog } from './FlowchartPumlDialog';
import { QuestionEditorDialog } from './QuestionEditorDialog';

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
  drawerNodeQuestion: BuilderQuestion | null;
  drawerNodeIndex: number;
  onDismissNodeDrawer: () => void;
  onSaveDrawerNode: (questionId: string, input: CreateVisualNodeInput) => void;
  pumlOpen: boolean;
  onPumlOpenChange: (open: boolean) => void;
  onApplyPumlDraft: (nextDraft: InterviewBuilderDraft) => void;
  newWorkspaceConfirmOpen: boolean;
  onNewWorkspaceConfirmOpenChange: (open: boolean) => void;
  onConfirmNewWorkspace: () => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Secondary confirmation, node editor, bottom node drawer, and PlantUML dialogs
 * hosted cleanly inside Mode Flowchart.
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
  drawerNodeQuestion,
  drawerNodeIndex,
  onDismissNodeDrawer,
  onSaveDrawerNode,
  pumlOpen,
  onPumlOpenChange,
  onApplyPumlDraft,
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
        stacked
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
        stacked
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onDismissDelete();
        }}
        title="Hapus pertanyaan ini?"
        description={
          deleteQuestion
            ? `Pertanyaan "${deleteQuestion.prompt.trim() || `#${deleteIndex + 1}`}" akan dihapus. Jalur panah yang mengarah ke pertanyaan ini akan dibiarkan terputus agar Anda bebas menyambungkannya ulang.`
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
        skepticismMode={draft.skepticismMode}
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
        key={drawerNodeQuestion?.id ?? 'flowchart-node-drawer-closed'}
        question={drawerNodeQuestion}
        orderNumber={drawerNodeIndex + 1}
        onDismiss={onDismissNodeDrawer}
        interviewId={interviewId}
        locale={draft.locale}
        skepticismMode={draft.skepticismMode}
        existingQuestions={draft.questions}
        onSaveNode={onSaveDrawerNode}
      />

      <ConfirmActionDialog
        open={newWorkspaceConfirmOpen}
        stacked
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
