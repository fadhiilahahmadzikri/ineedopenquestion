'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { downloadFlowchartPng, downloadFlowchartSvg } from '../lib/export-flowchart-image';
import { downloadFlowchartPuml } from '../lib/export-flowchart-puml';
import type { InterviewBuilderDraft } from './builder';
import type { FlowchartWorkspaceSnapshot } from './flowchart-diff';
import { computeArrangedFlowchartLayout } from './flowchart-layout-engine';
import {
  computeDraftFingerprint,
  hydrateInitialFlowchartWorkspace,
  markFlowchartStorageSynced,
  normalizeFlowchartHighlightWidth,
  saveFlowchartWorkspaceToStorage,
} from './flowchart-workspace-storage';
import type { FlowchartEdge, FlowchartNode } from './interview-flowchart';

export function resolveInitialWorkspaceSeeds(params: {
  interviewId?: string;
  initialDraft: InterviewBuilderDraft;
}) {
  const { interviewId, initialDraft } = params;
  const hydrated = hydrateInitialFlowchartWorkspace({ interviewId, initialDraft });
  const baselineArranged = computeArrangedFlowchartLayout(
    initialDraft,
    initialDraft.flowchartOrientation ?? 'horizontal',
  );
  const initialBaselineSnapshot: FlowchartWorkspaceSnapshot = {
    draft: initialDraft,
    positions:
      initialDraft.flowchartPositions && Object.keys(initialDraft.flowchartPositions).length > 0
        ? initialDraft.flowchartPositions
        : baselineArranged.positions,
    orientation: initialDraft.flowchartOrientation ?? 'horizontal',
    arrowStyle: initialDraft.flowchartArrowStyle ?? 'orthogonal',
    edgePattern: initialDraft.flowchartEdgePattern ?? 'dashed',
    animateEdges: initialDraft.flowchartAnimateEdges ?? true,
    highlightWidth:
      initialDraft.flowchartHighlightWidth ?? FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_DEFAULT_PX,
  };

  const seedArranged = computeArrangedFlowchartLayout(hydrated.draft, hydrated.orientation);
  const initialSeedSnapshot: FlowchartWorkspaceSnapshot = {
    draft: hydrated.draft,
    positions:
      Object.keys(hydrated.positions).length > 0 ? hydrated.positions : seedArranged.positions,
    orientation: hydrated.orientation,
    arrowStyle: hydrated.arrowStyle,
    edgePattern: hydrated.edgePattern,
    animateEdges: hydrated.animatedEdges,
    highlightWidth: hydrated.highlightWidth,
  };

  const restoredDirtyOnInit =
    computeDraftFingerprint(hydrated.draft) !== hydrated.baselineFingerprint ||
    JSON.stringify(initialSeedSnapshot.positions) !==
      JSON.stringify(initialBaselineSnapshot.positions) ||
    initialSeedSnapshot.orientation !== initialBaselineSnapshot.orientation ||
    initialSeedSnapshot.arrowStyle !== initialBaselineSnapshot.arrowStyle ||
    initialSeedSnapshot.edgePattern !== initialBaselineSnapshot.edgePattern ||
    initialSeedSnapshot.animateEdges !== initialBaselineSnapshot.animateEdges ||
    initialSeedSnapshot.highlightWidth !== initialBaselineSnapshot.highlightWidth;

  return {
    hydrated,
    initialBaselineSnapshot,
    initialSeedSnapshot,
    restoredDirtyOnInit,
  };
}

/**
 * Manages Flowchart Workspace persistence synchronization (instant localStorage mirror +
 * canonical DB save propagation) and SVG/PNG vector/raster export handlers.
 */
export function useFlowchartWorkspaceIo(params: {
  interviewId?: string;
  baselineFingerprint: string;
  activeSnapshot: FlowchartWorkspaceSnapshot;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  viewPreferences?: {
    nodeViewMode: 'standard' | 'simple';
    canvasChromeMode: 'full' | 'clean';
    minimapOpen: boolean;
  };
  onCommitDraftToForm: (nextDraft: InterviewBuilderDraft) => void;
  markHistorySaved: (saved?: FlowchartWorkspaceSnapshot) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const {
    interviewId,
    baselineFingerprint,
    activeSnapshot,
    nodes,
    edges,
    viewPreferences,
    onCommitDraftToForm,
    markHistorySaved,
    onDirtyChange,
  } = params;

  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    saveFlowchartWorkspaceToStorage(interviewId, {
      orientation: activeSnapshot.orientation,
      arrowStyle: activeSnapshot.arrowStyle,
      edgePattern: activeSnapshot.edgePattern,
      animatedEdges: activeSnapshot.animateEdges,
      highlightWidth: normalizeFlowchartHighlightWidth(activeSnapshot.highlightWidth),
      positions: activeSnapshot.positions,
      nodeViewMode: viewPreferences?.nodeViewMode,
      canvasChromeMode: viewPreferences?.canvasChromeMode,
      minimapOpen: viewPreferences?.minimapOpen,
      baselineFingerprint,
      draft: activeSnapshot.draft,
    });
  }, [activeSnapshot, baselineFingerprint, interviewId, viewPreferences]);

  const handleSaveToForm = useCallback(() => {
    const syncedDraft: InterviewBuilderDraft = {
      ...activeSnapshot.draft,
      flowchartOrientation: activeSnapshot.orientation,
      flowchartArrowStyle: activeSnapshot.arrowStyle,
      flowchartEdgePattern: activeSnapshot.edgePattern,
      flowchartAnimateEdges: activeSnapshot.animateEdges,
      flowchartHighlightWidth: normalizeFlowchartHighlightWidth(activeSnapshot.highlightWidth),
      flowchartPositions: activeSnapshot.positions,
    };
    onCommitDraftToForm(syncedDraft);
    const savedSnap: FlowchartWorkspaceSnapshot = {
      ...activeSnapshot,
      draft: syncedDraft,
    };
    markHistorySaved(savedSnap);
    markFlowchartStorageSynced(interviewId, syncedDraft);
    onDirtyChange(false);
    toast.success(
      'Perubahan flowchart diterapkan ke draf. Tekan Simpan wawancara untuk menyimpan ke database.',
    );
  }, [activeSnapshot, interviewId, markHistorySaved, onCommitDraftToForm, onDirtyChange]);

  const handleDownloadSvg = useCallback(() => {
    const { draft } = activeSnapshot;
    downloadFlowchartSvg(
      nodes,
      edges,
      draft.slug || draft.title || 'wawancara',
      draft.title || 'Flowchart Wawancara',
    );
    toast.success('Flowchart SVG berhasil diunduh.');
  }, [activeSnapshot, edges, nodes]);

  const handleDownloadPng = useCallback(async () => {
    setExportingPng(true);
    const { draft } = activeSnapshot;
    try {
      await downloadFlowchartPng(
        nodes,
        edges,
        draft.slug || draft.title || 'wawancara',
        draft.title || 'Flowchart Wawancara',
      );
      toast.success('Flowchart PNG berhasil diunduh.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengekspor flowchart PNG.');
    } finally {
      setExportingPng(false);
    }
  }, [activeSnapshot, edges, nodes]);

  const handleDownloadPuml = useCallback(() => {
    const { draft, orientation, edgePattern } = activeSnapshot;
    downloadFlowchartPuml(draft, {
      orientation,
      edgePattern,
      filenameSlug: draft.slug || draft.title || 'wawancara',
    });
    toast.success('Flowchart PUML berhasil diunduh.');
  }, [activeSnapshot]);

  return {
    exportingPng,
    handleSaveToForm,
    handleDownloadSvg,
    handleDownloadPng,
    handleDownloadPuml,
  };
}
