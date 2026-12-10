'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { FileSlidersIcon, WorkflowIcon } from 'lucide-react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';

interface FlowchartCoordinatorContextValue {
  open: boolean;
  setOpen: (next: boolean) => void;
  openFlowchart: () => void;
  importOpen: boolean;
  setImportOpen: (next: boolean) => void;
  openImport: () => void;
  shareOpen: boolean;
  setShareOpen: (next: boolean) => void;
  openShare: () => void;
}

const FlowchartCoordinatorContext = createContext<FlowchartCoordinatorContextValue | null>(null);

/**
 * Coordinates Mode Flowchart, Import & Patch, and Share modals between page headers
 * and the sibling InterviewBuilderForm / mobile SnackBar.
 */
export function InterviewFlowchartCoordinator({
  children,
  defaultOpenFlowchart = false,
}: {
  children: ReactNode;
  defaultOpenFlowchart?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpenFlowchart);
  const [importOpen, setImportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const openFlowchart = useCallback(() => {
    setOpen(true);
  }, []);

  const openImport = useCallback(() => {
    setImportOpen(true);
  }, []);

  const openShare = useCallback(() => {
    setShareOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      open,
      setOpen,
      openFlowchart,
      importOpen,
      setImportOpen,
      openImport,
      shareOpen,
      setShareOpen,
      openShare,
    }),
    [importOpen, open, openFlowchart, openImport, openShare, shareOpen],
  );

  return (
    <FlowchartCoordinatorContext.Provider value={value}>
      {children}
    </FlowchartCoordinatorContext.Provider>
  );
}

/**
 * Reads the builder modal coordinator when rendered inside an edit/new workspace.
 * Returns null outside coordinator boundaries (e.g. row actions or isolated tests).
 */
export function useOptionalFlowchartCoordinator(): FlowchartCoordinatorContextValue | null {
  return useContext(FlowchartCoordinatorContext);
}

/**
 * Import & Patch trigger shown on compact viewports (< lg), supporting compact header
 * icon mode or fluid full-width button mode above stepper tabs.
 */
export function InterviewBuilderImportButton({
  variant = 'icon',
}: {
  variant?: 'icon' | 'fluid';
}) {
  const coordinator = useOptionalFlowchartCoordinator();
  if (!coordinator) return null;

  if (variant === 'fluid') {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={coordinator.openImport}
        className="h-10 w-full justify-center gap-2 max-md:h-11 lg:hidden"
      >
        <FileSlidersIcon data-icon="inline-start" aria-hidden="true" />
        Impor &amp; Patch Massal
      </Button>
    );
  }

  return (
    <div className="lg:hidden">
      <ActionIconButton
        label="Impor & Patch Massal"
        variant="outline"
        size="icon"
        onClick={coordinator.openImport}
        icon={<FileSlidersIcon aria-hidden="true" />}
      />
    </div>
  );
}

/**
 * Direct visual Mode Flowchart launcher accessible inside both Create and Edit builder views.
 */
export function InterviewBuilderFlowchartButton({
  variant = 'button',
}: {
  variant?: 'button' | 'icon';
}) {
  const coordinator = useOptionalFlowchartCoordinator();
  if (!coordinator) return null;

  if (variant === 'icon') {
    return (
      <ActionIconButton
        label="Buka Mode Flowchart"
        variant="outline"
        size="icon"
        onClick={coordinator.openFlowchart}
        icon={<WorkflowIcon aria-hidden="true" />}
      />
    );
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={coordinator.openFlowchart}>
      <WorkflowIcon data-icon="inline-start" aria-hidden="true" />
      Mode Flowchart
    </Button>
  );
}
