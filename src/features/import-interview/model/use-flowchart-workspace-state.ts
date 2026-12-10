'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type OnNodeDrag,
} from '@xyflow/react';
import { toast } from 'sonner';
import { triggerJsonDownload } from '@/shared/lib/utils';
import {
  downloadFlowchartPng,
  downloadFlowchartSvg,
} from '../lib/export-flowchart-image';
import {
  patchBuilderQuestionAtIndex,
  removeBuilderQuestionAtIndex,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import {
  applyQuestionNodeColor,
  decorateFlowchartEdges,
  decorateFlowchartNodes,
  findQuestionEntryById,
  focusFlowchartNodeInViewport,
  resolveFlowItNodeLabel,
  resolveSwapPopoverPosition,
  type SwapMenuState,
} from './flowchart-workspace-decorations';
import {
  buildFlowchartGraph,
  type FlowchartEdge,
  type FlowchartNode,
} from './interview-flowchart';
import {
  applyFlowchartEdgeChange,
  findOverlappingQuestionNode,
  swapQuestionsOrder,
  validateFlowchartConnection,
  type PendingEdgeChange,
} from './interview-flowchart-mutations';
import { useFlowchartEdgeInteractions } from './use-flowchart-edge-interactions';
import { useFlowchartFlowIt } from './use-flowchart-flow-it';
import { useFlowchartHistory } from './use-flowchart-history';

interface UseFlowchartWorkspaceStateOptions {
  initialDraft: InterviewBuilderDraft;
  canvasWrapperRef: RefObject<HTMLDivElement | null>;
  onCommitDraftToForm: (nextDraft: InterviewBuilderDraft) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

/**
 * Coordinates ReactFlow graph layout, buffered O(1) Undo/Redo history, Flow It sequential
 * simulation, drag/drop question swap, edge rewiring, node coloring, and image exports.
 */
export function useFlowchartWorkspaceState({
  initialDraft,
  canvasWrapperRef,
  onCommitDraftToForm,
  onDirtyChange,
}: UseFlowchartWorkspaceStateOptions) {
  const reactFlow = useReactFlow<FlowchartNode, FlowchartEdge>();
  const preservedPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const dragOriginRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const [animatedEdges, setAnimatedEdges] = useState(true);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [swapMenu, setSwapMenu] = useState<SwapMenuState | null>(null);
  const [pendingEdgeConfirm, setPendingEdgeConfirm] = useState<{
    change: PendingEdgeChange;
    description: string;
  } | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [deleteQuestionId, setDeleteQuestionId] = useState<string | null>(null);
  const [colorPickerQuestionId, setColorPickerQuestionId] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const [exportingPng, setExportingPng] = useState(false);
  const [pumlOpen, setPumlOpen] = useState(false);

  const history = useFlowchartHistory({
    initialDraft,
    enabled: true,
    suspendShortcuts: Boolean(
      pendingEdgeConfirm || deleteQuestionId || editingQuestionId || pumlOpen,
    ),
  });
  const activeDraft = history.draft;

  useEffect(() => {
    onDirtyChange(history.isDirty);
  }, [history.isDirty, onDirtyChange]);

  const handleFocusNode = useCallback(
    (nodeId: string) => focusFlowchartNodeInViewport(reactFlow, nodeId),
    [reactFlow],
  );

  const flowIt = useFlowchartFlowIt({
    draft: activeDraft,
    onFocusNode: handleFocusNode,
  });

  const [{ nodes: initialNodes, edges: initialEdges }] = useState(() =>
    buildFlowchartGraph(initialDraft, undefined, { animatedEdges: true }),
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowchartNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowchartEdge>(initialEdges);

  useEffect(() => {
    const fresh = buildFlowchartGraph(activeDraft, preservedPositionsRef.current, {
      animatedEdges,
    });
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
  }, [activeDraft, animatedEdges, setEdges, setNodes]);

  useEffect(() => {
    if (!swapMenu) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setSwapMenu(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [swapMenu]);

  const handleConnectionAttempt = useCallback(
    (connection: Connection) => {
      if (flowIt.isPlaying) return;
      const check = validateFlowchartConnection(activeDraft, connection);
      if (!check.ok) {
        toast.error(check.reason);
        return;
      }
      setSwapMenu(null);
      setPendingEdgeConfirm({ change: check.change, description: check.description });
    },
    [activeDraft, flowIt.isPlaying],
  );

  const edgeUx = useFlowchartEdgeInteractions({
    reactFlow,
    nodes,
    edges,
    onConnectionAttempt: handleConnectionAttempt,
  });

  const handleConnect = useCallback(
    (connection: Connection) => {
      edgeUx.markNativeHandled();
      handleConnectionAttempt(connection);
    },
    [edgeUx, handleConnectionAttempt],
  );

  const handleReconnect = useCallback(
    (_oldEdge: Edge, newConnection: Connection) => {
      edgeUx.markNativeHandled();
      handleConnectionAttempt(newConnection);
    },
    [edgeUx, handleConnectionAttempt],
  );

  const handleEditQuestion = useCallback((questionId: string) => {
    setSwapMenu(null);
    setColorPickerQuestionId(null);
    setEditingQuestionId(questionId);
  }, []);

  const handleDeleteQuestion = useCallback(
    (questionId: string) => {
      if (activeDraft.questions.length <= 1) {
        toast.error('Minimal harus tersisa 1 pertanyaan dalam wawancara.');
        return;
      }
      setSwapMenu(null);
      setColorPickerQuestionId(null);
      setDeleteQuestionId(questionId);
    },
    [activeDraft.questions.length],
  );

  const handleOpenColorPicker = useCallback((questionId: string) => {
    setSwapMenu(null);
    setColorPickerQuestionId((prev) => (prev === questionId ? null : questionId));
  }, []);

  const handleChangeNodeColor = useCallback(
    (questionId: string, hex: string | undefined) => {
      history.commitDraft((curr) => applyQuestionNodeColor(curr, questionId, hex));
    },
    [history],
  );

  const handleToggleFlowIt = useCallback(() => {
    if (flowIt.isPlaying) {
      flowIt.stopFlowIt();
      return;
    }
    setSwapMenu(null);
    setColorPickerQuestionId(null);
    flowIt.startFlowIt();
  }, [flowIt]);

  const decoratedNodes = useMemo(
    () =>
      decorateFlowchartNodes(nodes, {
        dropTargetId,
        connectHoverNodeId: edgeUx.connectHoverNodeId,
        isPlaying: flowIt.isPlaying,
        flowItState: flowIt.state,
        onEditQuestion: handleEditQuestion,
        onDeleteQuestion: handleDeleteQuestion,
        onOpenColorPicker: handleOpenColorPicker,
        onToggleFlowIt: handleToggleFlowIt,
      }),
    [
      dropTargetId,
      edgeUx.connectHoverNodeId,
      flowIt.isPlaying,
      flowIt.state,
      handleDeleteQuestion,
      handleEditQuestion,
      handleOpenColorPicker,
      handleToggleFlowIt,
      nodes,
    ],
  );

  const decoratedEdges = useMemo(
    () =>
      decorateFlowchartEdges(edges, {
        animatedEdges,
        hoveredEdgeId: edgeUx.hoveredEdgeId,
        isPlaying: flowIt.isPlaying,
        flowItState: flowIt.state,
        onChooseBranch: flowIt.chooseBranch,
        onStartTargetPull: edgeUx.startEdgeTargetPull,
      }),
    [
      animatedEdges,
      edgeUx.hoveredEdgeId,
      edgeUx.startEdgeTargetPull,
      edges,
      flowIt.chooseBranch,
      flowIt.isPlaying,
      flowIt.state,
    ],
  );

  const handleAutoLayout = useCallback(() => {
    preservedPositionsRef.current.clear();
    setDropTargetId(null);
    setSwapMenu(null);
    const fresh = buildFlowchartGraph(activeDraft, undefined, { animatedEdges });
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
    requestAnimationFrame(() => {
      void reactFlow.fitView({ padding: 0.18, duration: 220 });
    });
  }, [activeDraft, animatedEdges, reactFlow, setEdges, setNodes]);

  const handleNodeDragStart: OnNodeDrag<FlowchartNode> = useCallback((_event, node) => {
    setSwapMenu(null);
    dragOriginRef.current.set(node.id, { ...node.position });
  }, []);

  const handleNodeDrag: OnNodeDrag<FlowchartNode> = useCallback(
    (_event, draggedNode) => {
      if (draggedNode.type !== 'question') return;
      const candidate = findOverlappingQuestionNode(draggedNode, nodes);
      setDropTargetId((prev) => (prev === (candidate?.id ?? null) ? prev : candidate?.id ?? null));
    },
    [nodes],
  );

  const handleNodeDragStop: OnNodeDrag<FlowchartNode> = useCallback(
    (event, draggedNode) => {
      setDropTargetId(null);
      if (draggedNode.type !== 'question') return;

      const candidate = findOverlappingQuestionNode(draggedNode, nodes);
      if (!candidate) {
        preservedPositionsRef.current.set(draggedNode.id, { ...draggedNode.position });
        return;
      }

      const origin = dragOriginRef.current.get(draggedNode.id);
      if (origin) {
        setNodes((prev) =>
          prev.map((n) => (n.id === draggedNode.id ? { ...n, position: origin } : n)),
        );
      }

      const coords = resolveSwapPopoverPosition(
        event as MouseEvent | TouchEvent,
        canvasWrapperRef.current?.getBoundingClientRect(),
      );
      setSwapMenu({
        sourceId: draggedNode.id,
        sourceOrder: draggedNode.data.orderNumber,
        targetId: candidate.id,
        targetOrder: candidate.data.orderNumber,
        ...coords,
      });
    },
    [canvasWrapperRef, nodes, setNodes],
  );

  const confirmSwapOrder = useCallback(() => {
    if (!swapMenu) return;
    const { sourceId, targetId, sourceOrder, targetOrder } = swapMenu;
    preservedPositionsRef.current.clear();
    history.commitDraft((curr) => ({
      ...curr,
      questions: swapQuestionsOrder(curr.questions, sourceId, targetId),
    }));
    setSwapMenu(null);
    toast.success(`Urutan pertanyaan #${sourceOrder} dan #${targetOrder} ditukar.`);
  }, [history, swapMenu]);

  const confirmEdgeChange = useCallback(() => {
    if (!pendingEdgeConfirm) return;
    const change = pendingEdgeConfirm.change;
    history.commitDraft((curr) => applyFlowchartEdgeChange(curr, change));
    setPendingEdgeConfirm(null);
    toast.success('Alur pertanyaan diperbarui.');
  }, [history, pendingEdgeConfirm]);

  const executeDeleteQuestion = useCallback(
    (withBackup = false) => {
      if (!deleteQuestionId) return;
      const idx = activeDraft.questions.findIndex((q) => q.id === deleteQuestionId);
      if (idx === -1 || activeDraft.questions.length <= 1) {
        setDeleteQuestionId(null);
        return;
      }
      const target = activeDraft.questions[idx]!;
      if (withBackup) {
        triggerJsonDownload(target, `backup-pertanyaan-${target.id}.json`);
      }
      if (editingQuestionId === target.id) setEditingQuestionId(null);
      if (colorPickerQuestionId === target.id) setColorPickerQuestionId(null);
      setDeleteQuestionId(null);
      history.commitDraft((curr) => {
        const targetIdx = curr.questions.findIndex((q) => q.id === target.id);
        if (targetIdx === -1 || curr.questions.length <= 1) return curr;
        return removeBuilderQuestionAtIndex(curr, targetIdx);
      });
      toast.success(`Pertanyaan #${idx + 1} dihapus dari alur.`);
    },
    [activeDraft.questions, colorPickerQuestionId, deleteQuestionId, editingQuestionId, history],
  );

  const handleSaveToForm = useCallback(() => {
    onCommitDraftToForm(activeDraft);
    history.markSaved(activeDraft);
    onDirtyChange(false);
    toast.success('Perubahan flowchart disimpan.');
  }, [activeDraft, history, onCommitDraftToForm, onDirtyChange]);

  const handleDownloadSvg = useCallback(() => {
    downloadFlowchartSvg(
      decoratedNodes,
      decoratedEdges,
      activeDraft.slug || activeDraft.title || 'wawancara',
      activeDraft.title || 'Flowchart Wawancara',
    );
    toast.success('Flowchart SVG berhasil diunduh.');
  }, [activeDraft.slug, activeDraft.title, decoratedEdges, decoratedNodes]);

  const handleDownloadPng = useCallback(async () => {
    setExportingPng(true);
    try {
      await downloadFlowchartPng(
        decoratedNodes,
        decoratedEdges,
        activeDraft.slug || activeDraft.title || 'wawancara',
        activeDraft.title || 'Flowchart Wawancara',
      );
      toast.success('Flowchart PNG berhasil diunduh.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengekspor flowchart PNG.');
    } finally {
      setExportingPng(false);
    }
  }, [activeDraft.slug, activeDraft.title, decoratedEdges, decoratedNodes]);

  const handlePatchEditingQuestion = useCallback(
    (patch: Partial<BuilderQuestion>) => {
      if (!editingQuestionId) return;
      history.commitDraft((curr) => {
        const idx = curr.questions.findIndex((q) => q.id === editingQuestionId);
        if (idx < 0) return curr;
        return {
          ...curr,
          questions: patchBuilderQuestionAtIndex(curr.questions, idx, patch),
        };
      });
    },
    [editingQuestionId, history],
  );

  const handleApplyPumlDraft = useCallback(
    (nextDraft: InterviewBuilderDraft) => {
      preservedPositionsRef.current.clear();
      history.commitDraft(nextDraft);
      requestAnimationFrame(() => {
        void reactFlow.fitView({ padding: 0.18, duration: 220 });
      });
    },
    [history, reactFlow],
  );

  const { index: editingIndex, question: editingQuestion } = findQuestionEntryById(
    activeDraft.questions,
    editingQuestionId,
  );
  const { index: deleteIndex, question: deleteQuestion } = findQuestionEntryById(
    activeDraft.questions,
    deleteQuestionId,
  );
  const { index: colorIndex, question: colorQuestion } = findQuestionEntryById(
    activeDraft.questions,
    colorPickerQuestionId,
  );

  const flowItNodeId = flowIt.state.currentNodeId;
  const flowItNodeLabel = useMemo(
    () => resolveFlowItNodeLabel(activeDraft, flowItNodeId),
    [activeDraft, flowItNodeId],
  );

  return {
    activeDraft,
    history,
    flowIt,
    flowItNodeLabel,
    animatedEdges,
    toggleAnimatedEdges: () => setAnimatedEdges((prev) => !prev),
    exportingPng,
    guideOpen,
    toggleGuide: () => setGuideOpen((prev) => !prev),
    closeGuide: () => setGuideOpen(false),
    pumlOpen,
    setPumlOpen,
    swapMenu,
    clearSwapMenu: () => setSwapMenu(null),
    pendingEdgeConfirm,
    dismissEdgeConfirm: () => setPendingEdgeConfirm(null),
    editingQuestion,
    editingIndex,
    dismissEdit: () => setEditingQuestionId(null),
    deleteQuestion,
    deleteIndex,
    dismissDelete: () => setDeleteQuestionId(null),
    colorQuestion,
    colorIndex,
    dismissColorPicker: () => setColorPickerQuestionId(null),
    decoratedNodes,
    decoratedEdges,
    onNodesChange,
    onEdgesChange,
    edgeUx,
    handleConnect,
    handleReconnect,
    handleNodeDragStart,
    handleNodeDrag,
    handleNodeDragStop,
    handleAutoLayout,
    handleChangeNodeColor,
    confirmSwapOrder,
    confirmEdgeChange,
    executeDeleteQuestion,
    handleSaveToForm,
    handleDownloadSvg,
    handleDownloadPng,
    handlePatchEditingQuestion,
    handleApplyPumlDraft,
  };
}
