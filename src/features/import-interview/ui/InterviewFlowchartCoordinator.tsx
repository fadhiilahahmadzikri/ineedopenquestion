'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { FileSlidersIcon } from 'lucide-react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';

interface FlowchartCoordinatorContextValue {
  open: boolean;
  setOpen: (next: boolean) => void;
  openFlowchart: () => void;
  importOpen: boolean;
  setImportOpen: (next: boolean) => void;
  openImport: () => void;
}

const FlowchartCoordinatorContext = createContext<FlowchartCoordinatorContextValue | null>(null);

/**
 * Coordinates Mode Flowchart and Import & Patch modals between sticky page
 * headers and the sibling InterviewBuilderForm without bypassing React data flow.
 */
export function InterviewFlowchartCoordinator({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const openFlowchart = useCallback(() => {
    setOpen(true);
  }, []);

  const openImport = useCallback(() => {
    setImportOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      open,
      setOpen,
      openFlowchart,
      importOpen,
      setImportOpen,
      openImport,
    }),
    [importOpen, open, openFlowchart, openImport],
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
 * Sticky-header Import & Patch icon trigger shown on compact viewports (< lg) so
 * the action stays anchored in the top header rather than sinking below the form.
 */
export function InterviewBuilderImportButton() {
  const coordinator = useOptionalFlowchartCoordinator();
  if (!coordinator) return null;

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
