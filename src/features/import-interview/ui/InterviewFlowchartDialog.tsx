'use client';

import { useCallback, useRef, useState } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import { ReactFlowProvider } from '@xyflow/react';
import type { FlowchartNodePositions } from '@/entities/interview';
import { cn } from '@/shared/lib/utils';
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
import type { BuilderUnsavedChangesReport } from '../model/builder-unsaved-diff';
import { UnsavedChangesGroupList } from './BuilderUnsavedChangesAccordion';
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

const EMPTY_REPORT: BuilderUnsavedChangesReport = { totalCount: 0, groups: [] };

/**
 * Full-canvas interactive flowchart modal with buffered O(1) Undo/Redo history,
 * agnostic save-on-close confirmation with expandable change breakdown, sequential
 * Flow It pause/resume simulation, and session-edited node recognition overlays.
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
  const unsavedReportRef = useRef<BuilderUnsavedChangesReport>(EMPTY_REPORT);
  const workspaceActionsRef = useRef<FlowchartWorkspaceActionsHandle | null>(null);
  const [closeConfirmReport, setCloseConfirmReport] = useState<BuilderUnsavedChangesReport | null>(
    null,
  );
  const [detailsOpen, setDetailsOpen] = useState(false);

  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  const handleUnsavedCountChange = useCallback((count: number) => {
    unsavedCountRef.current = count;
    dirtyRef.current = count > 0;
  }, []);

  const handleUnsavedReportChange = useCallback((report: BuilderUnsavedChangesReport) => {
    unsavedReportRef.current = report;
  }, []);

  const handleDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        onOpenChange(true);
        return;
      }
      if (unsavedCountRef.current > 0 || dirtyRef.current) {
        const snapshot = unsavedReportRef.current;
        const count = Math.max(1, snapshot.totalCount || unsavedCountRef.current);
        setDetailsOpen(false);
        setCloseConfirmReport({ totalCount: count, groups: snapshot.groups });
        return;
      }
      dirtyRef.current = false;
      unsavedCountRef.current = 0;
      unsavedReportRef.current = EMPTY_REPORT;
      onOpenChange(false);
    },
    [onOpenChange],
  );

  const resetAndClose = () => {
    dirtyRef.current = false;
    unsavedCountRef.current = 0;
    unsavedReportRef.current = EMPTY_REPORT;
    setCloseConfirmReport(null);
    setDetailsOpen(false);
    onOpenChange(false);
  };

  const handleSaveAndClose = () => {
    workspaceActionsRef.current?.saveToForm();
    resetAndClose();
  };

  const handleDiscardAndClose = () => {
    workspaceActionsRef.current?.discardChanges();
    resetAndClose();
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
                  onUnsavedChangesReportChange={handleUnsavedReportChange}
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
        open={closeConfirmReport !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setCloseConfirmReport(null);
            setDetailsOpen(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="w-full place-items-stretch text-left sm:place-items-stretch">
            <AlertDialogTitle>Simpan perubahan?</AlertDialogTitle>
            <div className="flex w-full items-center justify-between gap-2">
              <AlertDialogDescription className="text-left">
                {`Terdapat ${closeConfirmReport?.totalCount ?? 1} perubahan yang belum disimpan.`}
              </AlertDialogDescription>
              {closeConfirmReport && closeConfirmReport.groups.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setDetailsOpen((prev) => !prev)}
                  aria-expanded={detailsOpen}
                  aria-label="Lihat rincian perubahan flowchart"
                  title="Lihat rincian perubahan"
                  className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronDownIcon
                    className={cn(
                      'size-4 transition-transform duration-150',
                      detailsOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>
          </AlertDialogHeader>

          {detailsOpen && closeConfirmReport && closeConfirmReport.groups.length > 0 ? (
            <div
              data-slot="flowchart-close-diff-details"
              className="max-h-[38dvh] overflow-y-auto overscroll-contain rounded-lg border border-border/75 bg-muted/35 p-2"
            >
              <UnsavedChangesGroupList groups={closeConfirmReport.groups} />
            </div>
          ) : null}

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
