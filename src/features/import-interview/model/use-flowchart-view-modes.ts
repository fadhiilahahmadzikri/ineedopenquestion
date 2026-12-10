'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import type {
  FlowchartCanvasChromeMode,
  FlowchartNodeViewMode,
  FlowchartViewPreset,
} from '@/shared/hotkeys';

export interface FlowchartViewModesController {
  nodeViewMode: FlowchartNodeViewMode;
  canvasChromeMode: FlowchartCanvasChromeMode;
  minimapOpen: boolean;
  activeViewPreset: FlowchartViewPreset;
  setNodeViewMode: (mode: FlowchartNodeViewMode) => void;
  setCanvasChromeMode: (mode: FlowchartCanvasChromeMode) => void;
  setMinimapOpen: (open: boolean) => void;
  toggleSimpleView: () => void;
  toggleCleanView: () => void;
  exitCleanView: () => void;
  toggleMinimap: () => void;
  applyViewPreset: (preset: FlowchartViewPreset) => void;
}

/**
 * Manages client-persisted presentation modes (Scientific Simple nodes, Clean Canvas chrome,
 * and GTA radar Minimap visibility) independently of business-level interview mutations.
 */
export function useFlowchartViewModes(initial?: {
  nodeViewMode?: FlowchartNodeViewMode;
  canvasChromeMode?: FlowchartCanvasChromeMode;
  minimapOpen?: boolean;
}): FlowchartViewModesController {
  const [nodeViewMode, setNodeViewMode] = useState<FlowchartNodeViewMode>(
    initial?.nodeViewMode ?? 'standard',
  );
  const [canvasChromeMode, setCanvasChromeMode] = useState<FlowchartCanvasChromeMode>(
    initial?.canvasChromeMode ?? 'full',
  );
  const [minimapOpen, setMinimapOpen] = useState<boolean>(initial?.minimapOpen ?? true);

  const toggleSimpleView = useCallback(() => {
    setNodeViewMode((prev) => {
      const next = prev === 'simple' ? 'standard' : 'simple';
      toast.success(
        next === 'simple'
          ? 'Mode Simple aktif: pertanyaan tampil penuh tanpa dekorasi.'
          : 'Tampilan node dikembalikan ke Standar.',
      );
      return next;
    });
  }, []);

  const toggleCleanView = useCallback(() => {
    setCanvasChromeMode((prev) => {
      const next = prev === 'clean' ? 'full' : 'clean';
      toast.success(
        next === 'clean'
          ? 'Mode Clean aktif. Tekan Esc atau klik kanan kanvas untuk kembali.'
          : 'Bilah alat Studio ditampilkan kembali.',
      );
      return next;
    });
  }, []);

  const exitCleanView = useCallback(() => {
    setCanvasChromeMode((prev) => {
      if (prev !== 'clean') return prev;
      toast.success('Bilah alat Studio ditampilkan kembali.');
      return 'full';
    });
  }, []);

  const toggleMinimap = useCallback(() => {
    setMinimapOpen((prev) => !prev);
  }, []);

  const applyViewPreset = useCallback((preset: FlowchartViewPreset) => {
    if (preset === 'standard') {
      setNodeViewMode('standard');
      setCanvasChromeMode('full');
      return;
    }
    if (preset === 'simple') {
      setNodeViewMode('simple');
      setCanvasChromeMode('full');
      return;
    }
    setCanvasChromeMode('clean');
  }, []);

  const activeViewPreset: FlowchartViewPreset =
    canvasChromeMode === 'clean'
      ? 'clean'
      : nodeViewMode === 'simple'
        ? 'simple'
        : 'standard';

  return {
    nodeViewMode,
    canvasChromeMode,
    minimapOpen,
    activeViewPreset,
    setNodeViewMode,
    setCanvasChromeMode,
    setMinimapOpen,
    toggleSimpleView,
    toggleCleanView,
    exitCleanView,
    toggleMinimap,
    applyViewPreset,
  };
}
