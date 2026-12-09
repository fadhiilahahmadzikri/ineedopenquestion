'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface FlowchartCoordinatorContextValue {
  open: boolean;
  setOpen: (next: boolean) => void;
  openFlowchart: () => void;
}

const FlowchartCoordinatorContext = createContext<FlowchartCoordinatorContextValue | null>(null);

/**
 * Coordinates opening Mode Flowchart between the sticky page header menu
 * and the sibling InterviewBuilderForm without bypassing React data flow.
 */
export function InterviewFlowchartCoordinator({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  const openFlowchart = useCallback(() => {
    setOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      open,
      setOpen,
      openFlowchart,
    }),
    [open, openFlowchart],
  );

  return (
    <FlowchartCoordinatorContext.Provider value={value}>
      {children}
    </FlowchartCoordinatorContext.Provider>
  );
}

/**
 * Reads the flowchart coordinator when rendered inside an edit workspace.
 * Returns null outside coordinator boundaries (e.g. row actions or isolated tests).
 */
export function useOptionalFlowchartCoordinator(): FlowchartCoordinatorContextValue | null {
  return useContext(FlowchartCoordinatorContext);
}
