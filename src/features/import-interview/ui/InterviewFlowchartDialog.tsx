'use client';

import { useCallback, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { TooltipProvider } from '@/shared/ui/tooltip';
import type { InterviewBuilderDraft } from '../model/builder';
import { FlowchartCanvasWorkspace } from './FlowchartCanvasWorkspace';

interface InterviewFlowchartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interviewId?: string;
  draft: InterviewBuilderDraft;
  onApplyDraft: (nextDraft: InterviewBuilderDraft) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Full-canvas interactive flowchart modal with buffered O(1) Undo/Redo history,
 * explicit Save confirmation, sequential Flow It simulation, and node styling overlays.
 */
export function InterviewFlowchartDialog({
  open,
  onOpenChange,
  interviewId,
  draft,
  onApplyDraft,
  getError,
  onTouchField,
}: InterviewFlowchartDialogProps) {
  const dirtyRef = useRef(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  const handleDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        onOpenChange(true);
        return;
      }
      if (dirtyRef.current) {
        setDiscardConfirmOpen(true);
        return;
      }
      dirtyRef.current = false;
      onOpenChange(false);
    },
    [onOpenChange],
  );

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
                  onCommitDraftToForm={onApplyDraft}
                  onDirtyChange={handleDirtyChange}
                  getError={getError}
                  onTouchField={onTouchField}
                />
              </ReactFlowProvider>
            </TooltipProvider>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={discardConfirmOpen}
        onOpenChange={setDiscardConfirmOpen}
        title="Buang perubahan yang belum disimpan?"
        description="Anda mengubah alur atau warna pertanyaan di Mode Flowchart. Jika ditutup sekarang, perubahan belum akan masuk ke formulir."
        confirmLabel="Buang & Tutup"
        cancelLabel="Tetap di Editor"
        variant="destructive"
        onConfirm={() => {
          dirtyRef.current = false;
          setDiscardConfirmOpen(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
