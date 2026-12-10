'use client';

import { useCallback } from 'react';
import type {
  FlowchartArrowStyle,
  FlowchartEdgeColorKey,
  FlowchartEdgePattern,
  FlowchartOrientation,
} from '@/entities/interview';
import type { FlowchartNodeViewMode } from '@/shared/hotkeys';
import type { InterviewBuilderDraft } from './builder';
import type {
  FlowchartHistoryActionMeta,
  FlowchartWorkspaceSnapshot,
} from './flowchart-diff';
import { rearrangeFlowchartUseCase } from './flowchart-workspace-actions';
import { normalizeFlowchartHighlightWidth } from './flowchart-workspace-storage';
import {
  applyFlowchartEdgeColor,
  applyQuestionNodeColor,
  resetAllFlowchartEdgeColors,
} from './flowchart-workspace-decorations';
import type { FlowchartPositionTransitionMode } from './use-flowchart-position-tween';

interface UseFlowchartStyleActionsOptions {
  activeSnapshot: FlowchartWorkspaceSnapshot;
  nodeViewMode?: FlowchartNodeViewMode;
  commitDraft: (
    nextOrUpdater:
      | InterviewBuilderDraft
      | ((current: InterviewBuilderDraft) => InterviewBuilderDraft),
    meta?: FlowchartHistoryActionMeta,
  ) => void;
  commitSnapshot: (
    nextOrUpdater:
      | FlowchartWorkspaceSnapshot
      | ((current: FlowchartWorkspaceSnapshot) => FlowchartWorkspaceSnapshot),
    meta?: FlowchartHistoryActionMeta,
  ) => void;
  resetDragMenuState: () => void;
  clearContextMenu: () => void;
  setTransitionMode: (mode: FlowchartPositionTransitionMode) => void;
  onFitView: (duration?: number) => void;
}

/**
 * Provides layout orientation, crossing-free rearrange, arrow style, line pattern,
 * animation rail toggle, and node/arrow color mutation handlers backed by snapshot history.
 */
export function useFlowchartStyleActions({
  activeSnapshot,
  nodeViewMode = 'standard',
  commitDraft,
  commitSnapshot,
  resetDragMenuState,
  clearContextMenu,
  setTransitionMode,
  onFitView,
}: UseFlowchartStyleActionsOptions) {
  const handleChangeNodeColor = useCallback(
    (questionId: string, hex: string | undefined) => {
      commitDraft(
        (curr) => applyQuestionNodeColor(curr, questionId, hex),
        { actionLabel: 'Ubah warna node', kind: 'style' },
      );
    },
    [commitDraft],
  );

  const handleChangeEdgeColor = useCallback(
    (key: FlowchartEdgeColorKey, hex: string | undefined) => {
      commitDraft(
        (curr) => applyFlowchartEdgeColor(curr, key, hex),
        { actionLabel: 'Ubah warna panah', kind: 'style' },
      );
    },
    [commitDraft],
  );

  const handleResetAllEdgeColors = useCallback(() => {
    commitDraft(
      (curr) => resetAllFlowchartEdgeColors(curr),
      { actionLabel: 'Reset semua warna panah', kind: 'style' },
    );
  }, [commitDraft]);

  const handleAutoLayout = useCallback(() => {
    resetDragMenuState();
    clearContextMenu();
    setTransitionMode('rearrange-stagger');
    commitSnapshot(
      (curr) => rearrangeFlowchartUseCase.execute(curr, undefined, nodeViewMode),
      { actionLabel: 'Rapikan layout diagram', kind: 'layout' },
    );
    requestAnimationFrame(() => onFitView(320));
  }, [clearContextMenu, commitSnapshot, nodeViewMode, onFitView, resetDragMenuState, setTransitionMode]);

  const handleChangeOrientation = useCallback(
    (nextOrientation: FlowchartOrientation) => {
      if (nextOrientation === activeSnapshot.orientation) return;
      resetDragMenuState();
      clearContextMenu();
      setTransitionMode('rearrange-stagger');
      commitSnapshot(
        (curr) => rearrangeFlowchartUseCase.execute(curr, nextOrientation, nodeViewMode),
        {
          actionLabel:
            nextOrientation === 'vertical'
              ? 'Ubah orientasi Vertikal'
              : 'Ubah orientasi Horizontal',
          kind: 'layout',
        },
      );
      requestAnimationFrame(() => onFitView(320));
    },
    [
      activeSnapshot.orientation,
      clearContextMenu,
      commitSnapshot,
      nodeViewMode,
      onFitView,
      resetDragMenuState,
      setTransitionMode,
    ],
  );

  const handleChangeArrowStyle = useCallback(
    (nextStyle: FlowchartArrowStyle) => {
      if (nextStyle === activeSnapshot.arrowStyle) return;
      commitSnapshot(
        (curr) => ({ ...curr, arrowStyle: nextStyle }),
        { actionLabel: `Gaya panah: ${nextStyle}`, kind: 'style' },
      );
    },
    [activeSnapshot.arrowStyle, commitSnapshot],
  );

  const handleChangeEdgePattern = useCallback(
    (nextPattern: FlowchartEdgePattern) => {
      if (nextPattern === activeSnapshot.edgePattern) return;
      commitSnapshot(
        (curr) => ({ ...curr, edgePattern: nextPattern }),
        {
          actionLabel:
            nextPattern === 'solid' ? 'Pola garis: Solid' : 'Pola garis: Putus-putus',
          kind: 'style',
        },
      );
    },
    [activeSnapshot.edgePattern, commitSnapshot],
  );

  const handleToggleAnimateEdges = useCallback(() => {
    commitSnapshot(
      (curr) => ({ ...curr, animateEdges: !curr.animateEdges }),
      {
        actionLabel: activeSnapshot.animateEdges
          ? 'Matikan animasi garis'
          : 'Hidupkan animasi garis',
        kind: 'style',
      },
    );
  }, [activeSnapshot.animateEdges, commitSnapshot]);

  const handleChangeHighlightWidth = useCallback(
    (nextWidth: number) => {
      const normalized = normalizeFlowchartHighlightWidth(nextWidth);
      if (normalized === activeSnapshot.highlightWidth) return;
      commitSnapshot(
        (curr) => ({ ...curr, highlightWidth: normalized }),
        { actionLabel: `Ketebalan highlight: ${normalized} px`, kind: 'style' },
      );
    },
    [activeSnapshot.highlightWidth, commitSnapshot],
  );

  return {
    handleChangeNodeColor,
    handleChangeEdgeColor,
    handleResetAllEdgeColors,
    handleAutoLayout,
    handleChangeOrientation,
    handleChangeArrowStyle,
    handleChangeEdgePattern,
    handleToggleAnimateEdges,
    handleChangeHighlightWidth,
  };
}
