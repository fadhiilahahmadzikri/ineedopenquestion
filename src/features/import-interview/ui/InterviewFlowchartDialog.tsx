'use client';

import { useCallback, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import type { FlowchartNodePositions } from '@/entities/interview';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { TooltipProvider } from '@/shared/ui/tooltip';
import type { BuilderQuestion, InterviewBuilderDraft } from '../model/builder';
import {
  FlowchartCanvasWorkspace,
  type FlowchartWorkspaceActionsHandle,
} from './FlowchartCanvasWorkspace';

interface InterviewFlowchartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interviewId?: string;
  draft: InterviewBuilderDraft;
  sessionBaselineQuestions?: readonly BuilderQuestion[];
  sessionBaselinePositions?: FlowchartNodePositions;
  onApplyDraft: (nextDraft: InterviewBuilderDraft) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Full-canvas interactive flowchart modal with buffered O(1) Undo/Redo history,
 * agnostic save-on-close confirmation, sequential Flow It pause/resume simulation,
 * and session-edited node recognition overlays.
 */
export function InterviewFlowchartDialog({
  open,
  onOpenChange,
  interviewId,
  draft,
  sessionBaselineQuestions,
  sessionBaselinePositions,
  onApplyDraft,
  getError,
  onTouchField,
}: InterviewFlowchartDialogProps) {
  const dirtyRef = useRef(false);
  const unsavedCountRef = useRef(0);
  const workspaceActionsRef = useRef<FlowchartWorkspaceActionsHandle | null>(null);
  const [closeConfirmCount, setCloseConfirmCount] = useState<number | null>(null);

  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  const handleUnsavedCountChange = useCallback((count: number) => {
    unsavedCountRef.current = count;
    dirtyRef.current = count > 0;
  }, []);

  const handleDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        onOpenChange(true);
        return;
      }
      if (unsavedCountRef.current > 0 || dirtyRef.current) {
        setCloseConfirmCount(Math.max(1, unsavedCountRef.current));
        return;
      }
      dirtyRef.current = false;
      unsavedCountRef.current = 0;
      onOpenChange(false);
    },
    [onOpenChange],
  );

  const handleSaveAndClose = () => {
    workspaceActionsRef.current?.saveToForm();
    dirtyRef.current = false;
    unsavedCountRef.current = 0;
    setCloseConfirmCount(null);
    onOpenChange(false);
  };

  const handleDiscardAndClose = () => {
    workspaceActionsRef.current?.discardChanges();
    dirtyRef.current = false;
    unsavedCountRef.current = 0;
    setCloseConfirmCount(null);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          flush
          showCloseButton={false}
          hotkeyScope="flowchart-workspace"
          hotkeyExclusive
          className="h-[90dvh] w-[calc(100%-1.5rem)] max-w-6xl sm:max-w-[min(92rem,calc(100vw-2rem))]"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Mode Flowchart Pertanyaan</DialogTitle>
            <DialogDescription>
              Editor visual alur dan urutan pertanyaan wawancara.
            </DialogDescription>
          </DialogHeader>

          {open ? (
            <TooltipProvider delay={180}>
              <ReactFlowProvider>
                <FlowchartCanvasWorkspace
                  interviewId={interviewId}
                  initialDraft={draft}
                  sessionBaselineQuestions={sessionBaselineQuestions}
                  sessionBaselinePositions={sessionBaselinePositions}
                  onCommitDraftToForm={onApplyDraft}
                  onDirtyChange={handleDirtyChange}
                  onUnsavedChangeCountChange={handleUnsavedCountChange}
                  actionsRef={workspaceActionsRef}
                  getError={getError}
                  onTouchField={onTouchField}
                />
              </ReactFlowProvider>
            </TooltipProvider>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={closeConfirmCount !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setCloseConfirmCount(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Simpan perubahan?</AlertDialogTitle>
            <AlertDialogDescription>
              {`Terdapat ${closeConfirmCount ?? 1} perubahan yang belum disimpan.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              onClick={handleDiscardAndClose}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              Buang
            </Button>
            <AlertDialogAction onClick={handleSaveAndClose}>Simpan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
