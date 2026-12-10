'use client';

import { useCallback, useState } from 'react';
import type { Connection } from '@xyflow/react';
import { toast } from 'sonner';
import { triggerJsonDownload } from '@/shared/lib/utils';
import {
  nextAvailableQuestionId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import type {
  FlowchartHistoryActionMeta,
  FlowchartWorkspaceSnapshot,
} from './flowchart-diff';
import { computeArrangedFlowchartLayout } from './flowchart-layout-engine';
import {
  createBlankWorkspaceUseCase,
  detachFlowchartEdgeUseCase,
  patchFlowchartQuestionUseCase,
  removeFlowchartNodesBatchUseCase,
  removeFlowchartNodeUseCase,
  setFlowchartStartNodeUseCase,
  spawnOrphanNodeUseCase,
  updateVisualNodeUseCase,
  type CreateVisualNodeInput,
} from './flowchart-workspace-actions';
import { findQuestionEntryById } from './flowchart-workspace-decorations';
import type { FlowchartSourceHandle } from './interview-flowchart';
import {
  applyFlowchartEdgeChange,
  validateFlowchartConnection,
  type PendingEdgeChange,
} from './interview-flowchart-mutations';
import type { FlowchartPositionTransitionMode } from './use-flowchart-position-tween';

interface UseFlowchartWorkspaceDialogsOptions {
  activeDraft: InterviewBuilderDraft;
  clearSwapMenu: () => void;
  resetDragMenuState: () => void;
  onFocusNode: (nodeId: string) => void;
  onFitView: (duration?: number) => void;
  setTransitionMode: (mode: FlowchartPositionTransitionMode) => void;
  commitSnapshot: (
    nextOrUpdater:
      | FlowchartWorkspaceSnapshot
      | ((current: FlowchartWorkspaceSnapshot) => FlowchartWorkspaceSnapshot),
    meta?: FlowchartHistoryActionMeta,
  ) => void;
  commitDraft: (
    nextOrUpdater:
      | InterviewBuilderDraft
      | ((current: InterviewBuilderDraft) => InterviewBuilderDraft),
    meta?: FlowchartHistoryActionMeta,
  ) => void;
}

/**
 * Coordinates Flowchart modal/drawer sub-UI triggers, immediate Draw.io orphan node spawn,
 * non-bridging node deletion, context menu actions, and PUML sync.
 */
export function useFlowchartWorkspaceDialogs({
  activeDraft,
  clearSwapMenu,
  resetDragMenuState,
  onFocusNode,
  onFitView,
  setTransitionMode,
  commitSnapshot,
  commitDraft,
}: UseFlowchartWorkspaceDialogsOptions) {
  const [pendingEdgeConfirm, setPendingEdgeConfirm] = useState<{
    change: PendingEdgeChange;
    description: string;
  } | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [nodeDrawerQuestionId, setNodeDrawerQuestionId] = useState<string | null>(null);
  const [newWorkspaceConfirmOpen, setNewWorkspaceConfirmOpen] = useState(false);
  const [deleteQuestionId, setDeleteQuestionId] = useState<string | null>(null);
  const [colorPickerQuestionId, setColorPickerQuestionId] = useState<string | null>(null);
  const [edgeColorsOpen, setEdgeColorsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [pumlOpen, setPumlOpen] = useState(false);

  const suspendShortcuts = Boolean(
    pendingEdgeConfirm ||
      deleteQuestionId ||
      editingQuestionId ||
      nodeDrawerQuestionId ||
      newWorkspaceConfirmOpen ||
      pumlOpen,
  );

  const closeOverlayPanels = useCallback(() => {
    clearSwapMenu();
    setColorPickerQuestionId(null);
    setEdgeColorsOpen(false);
  }, [clearSwapMenu]);

  const handleEditQuestion = useCallback(
    (questionId: string) => {
      clearSwapMenu();
      setColorPickerQuestionId(null);
      setNodeDrawerQuestionId(null);
      setEditingQuestionId(questionId);
      onFocusNode(questionId);
    },
    [clearSwapMenu, onFocusNode],
  );

  const handleDeleteQuestion = useCallback(
    (questionId: string) => {
      if (activeDraft.questions.length <= 1) {
        toast.error('Minimal harus tersisa 1 pertanyaan dalam wawancara.');
        return;
      }
      clearSwapMenu();
      setColorPickerQuestionId(null);
      setDeleteQuestionId(questionId);
    },
    [activeDraft.questions.length, clearSwapMenu],
  );

  const handleOpenColorPicker = useCallback(
    (questionId: string) => {
      clearSwapMenu();
      setEdgeColorsOpen(false);
      setColorPickerQuestionId((prev) => (prev === questionId ? null : questionId));
    },
    [clearSwapMenu],
  );

  const handleToggleEdgeColors = useCallback(() => {
    clearSwapMenu();
    setColorPickerQuestionId(null);
    setEdgeColorsOpen((prev) => !prev);
  }, [clearSwapMenu]);

  const spawnAndOpenNodeDrawer = useCallback(
    (preferredCenter?: { x: number; y: number }) => {
      const expectedCreatedId = nextAvailableQuestionId(activeDraft.questions);
      clearSwapMenu();
      setTransitionMode('undo-redo');
      commitSnapshot(
        (curr) => spawnOrphanNodeUseCase.execute(curr, preferredCenter).snapshot,
        {
          actionLabel: 'Tambah node baru di kanvas',
          kind: 'question',
        },
      );
      setNodeDrawerQuestionId(expectedCreatedId);
      requestAnimationFrame(() => onFocusNode(expectedCreatedId));
    },
    [activeDraft.questions, clearSwapMenu, commitSnapshot, onFocusNode, setTransitionMode],
  );

  const handleSaveDrawerNode = useCallback(
    (questionId: string, input: CreateVisualNodeInput) => {
      commitSnapshot(
        (curr) => updateVisualNodeUseCase.execute(curr, questionId, input),
        {
          actionLabel: `Isi node (${input.prompt.trim().slice(0, 22)})`,
          kind: 'question',
        },
      );
      setNodeDrawerQuestionId(null);
      toast.success('Detail node diperbarui.');
    },
    [commitSnapshot],
  );

  const confirmNewWorkspace = useCallback(
    (customTitle?: string) => {
      resetDragMenuState();
      setEditingQuestionId(null);
      setNodeDrawerQuestionId(null);
      setColorPickerQuestionId(null);
      setTransitionMode('rearrange-stagger');
      commitSnapshot(
        () => createBlankWorkspaceUseCase.execute(customTitle),
        { actionLabel: 'Buat workspace baru', kind: 'workspace' },
      );
      setNewWorkspaceConfirmOpen(false);
      toast.success('Workspace flowchart baru dimulai.');
      requestAnimationFrame(() => onFitView(280));
    },
    [commitSnapshot, onFitView, resetDragMenuState, setTransitionMode],
  );

  const confirmEdgeChange = useCallback(() => {
    if (!pendingEdgeConfirm) return;
    const change = pendingEdgeConfirm.change;
    commitDraft(
      (curr) => applyFlowchartEdgeChange(curr, change),
      { actionLabel: pendingEdgeConfirm.description.replace(/\?$/, ''), kind: 'edge' },
    );
    setPendingEdgeConfirm(null);
    toast.success('Alur pertanyaan diperbarui.');
  }, [commitDraft, pendingEdgeConfirm]);

  const handleDetachSingleEdge = useCallback(
    (sourceId: string, sourceHandle: FlowchartSourceHandle, labelSummary: string) => {
      commitDraft(
        (curr) => detachFlowchartEdgeUseCase.executeSingle(curr, sourceId, sourceHandle),
        { actionLabel: `Putus jalur (${labelSummary})`, kind: 'edge' },
      );
      toast.success('Jalur panah diputus.');
    },
    [commitDraft],
  );

  const handleDetachOutgoingEdges = useCallback(
    (questionId: string, orderNumber: number) => {
      commitDraft(
        (curr) => detachFlowchartEdgeUseCase.executeAllOutgoing(curr, questionId),
        { actionLabel: `Putus semua jalur keluar #${orderNumber}`, kind: 'edge' },
      );
      toast.success(`Jalur keluar #${orderNumber} diputus.`);
    },
    [commitDraft],
  );

  const handleSetStartQuestion = useCallback(
    (questionId: string, orderNumber: number) => {
      commitDraft(
        (curr) => setFlowchartStartNodeUseCase.execute(curr, questionId),
        { actionLabel: `Jadikan #${orderNumber} pertanyaan awal`, kind: 'edge' },
      );
      toast.success(`Mulai diarahkan ke Pertanyaan #${orderNumber}.`);
    },
    [commitDraft],
  );

  const executeDeleteQuestion = useCallback(
    (withBackup = false) => {
      if (!deleteQuestionId) return;
      const target = activeDraft.questions.find((q) => q.id === deleteQuestionId);
      if (!target || activeDraft.questions.length <= 1) {
        setDeleteQuestionId(null);
        return;
      }
      if (withBackup) {
        triggerJsonDownload(target, `backup-pertanyaan-${target.id}.json`);
      }
      if (editingQuestionId === target.id) setEditingQuestionId(null);
      if (nodeDrawerQuestionId === target.id) setNodeDrawerQuestionId(null);
      if (colorPickerQuestionId === target.id) setColorPickerQuestionId(null);
      setDeleteQuestionId(null);
      commitSnapshot(
        (curr) => removeFlowchartNodeUseCase.execute(curr, target.id)?.snapshot ?? curr,
        { actionLabel: `Hapus node (${target.id}) tanpa auto-sambung`, kind: 'question' },
      );
      toast.success('Pertanyaan dihapus. Node sekitar tetap terputus sampai Anda menyambungkannya.');
    },
    [activeDraft.questions, colorPickerQuestionId, commitSnapshot, deleteQuestionId, editingQuestionId, nodeDrawerQuestionId],
  );

  const handleBatchDeleteQuestions = useCallback(
    (questionIds: readonly string[]): boolean => {
      const existingIds = new Set(activeDraft.questions.map((q) => q.id));
      const validIds = questionIds.filter((id) => existingIds.has(id));
      if (validIds.length === 0) return false;
      if (activeDraft.questions.length - validIds.length < 1) {
        toast.error('Minimal harus tersisa 1 pertanyaan dalam wawancara.');
        return false;
      }
      clearSwapMenu();
      if (editingQuestionId && validIds.includes(editingQuestionId)) setEditingQuestionId(null);
      if (nodeDrawerQuestionId && validIds.includes(nodeDrawerQuestionId)) {
        setNodeDrawerQuestionId(null);
      }
      if (colorPickerQuestionId && validIds.includes(colorPickerQuestionId)) {
        setColorPickerQuestionId(null);
      }
      commitSnapshot(
        (curr) => removeFlowchartNodesBatchUseCase.execute(curr, validIds)?.snapshot ?? curr,
        {
          actionLabel:
            validIds.length === 1
              ? `Hapus node (${validIds[0]})`
              : `Hapus ${validIds.length} node terpilih`,
          kind: 'question',
        },
      );
      toast.success(
        validIds.length === 1
          ? '1 node dihapus (Ctrl+Z untuk mengurungkan).'
          : `${validIds.length} node dihapus (Ctrl+Z untuk mengurungkan).`,
      );
      return true;
    },
    [
      activeDraft.questions,
      clearSwapMenu,
      colorPickerQuestionId,
      commitSnapshot,
      editingQuestionId,
      nodeDrawerQuestionId,
    ],
  );

  const handleBatchDetachEdges = useCallback(
    (
      edgesToDetach: ReadonlyArray<{
        sourceId: string;
        sourceHandle: FlowchartSourceHandle;
      }>,
    ) => {
      if (edgesToDetach.length === 0) return;
      commitDraft(
        (curr) => detachFlowchartEdgeUseCase.executeBatch(curr, edgesToDetach),
        {
          actionLabel:
            edgesToDetach.length === 1
              ? 'Putus 1 jalur panah'
              : `Putus ${edgesToDetach.length} jalur panah`,
          kind: 'edge',
        },
      );
      toast.success(
        edgesToDetach.length === 1
          ? '1 jalur panah diputus.'
          : `${edgesToDetach.length} jalur panah diputus.`,
      );
    },
    [commitDraft],
  );

  const handleMoveBoundaryNode = useCallback(
    (boundaryId: string, topLeftPosition: { x: number; y: number }, label: string) => {
      clearSwapMenu();
      setTransitionMode('undo-redo');
      commitSnapshot(
        (curr) => ({
          ...curr,
          positions: {
            ...curr.positions,
            [boundaryId]: {
              x: Math.round(topLeftPosition.x * 100) / 100,
              y: Math.round(topLeftPosition.y * 100) / 100,
            },
          },
        }),
        { actionLabel: `Pindahkan ${label}`, kind: 'move' },
      );
      requestAnimationFrame(() => onFocusNode(boundaryId));
    },
    [clearSwapMenu, commitSnapshot, onFocusNode, setTransitionMode],
  );

  const handlePatchEditingQuestion = useCallback(
    (patch: Partial<BuilderQuestion>) => {
      if (!editingQuestionId) return;
      commitSnapshot(
        (curr) => patchFlowchartQuestionUseCase.execute(curr, editingQuestionId, patch),
        { actionLabel: `Edit pertanyaan (${editingQuestionId})`, kind: 'question' },
      );
    },
    [commitSnapshot, editingQuestionId],
  );

  const handleConnectionAttempt = useCallback(
    (
      connection: Connection,
      options: { locked: boolean; clearContextMenu: () => void },
    ) => {
      if (options.locked) return;
      const check = validateFlowchartConnection(activeDraft, connection);
      if (!check.ok) {
        toast.error(check.reason);
        return;
      }
      clearSwapMenu();
      options.clearContextMenu();
      setPendingEdgeConfirm({ change: check.change, description: check.description });
    },
    [activeDraft, clearSwapMenu],
  );

  const handleApplyPumlDraft = useCallback(
    (nextDraft: InterviewBuilderDraft) => {
      resetDragMenuState();
      setTransitionMode('rearrange-stagger');
      commitSnapshot(
        (curr) => {
          const { positions } = computeArrangedFlowchartLayout(nextDraft, curr.orientation);
          return { ...curr, draft: nextDraft, positions };
        },
        { actionLabel: 'Perbarui alur via kode PUML', kind: 'question' },
      );
      requestAnimationFrame(() => onFitView(240));
    },
    [commitSnapshot, onFitView, resetDragMenuState, setTransitionMode],
  );

  const { index: editingIndex, question: editingQuestion } = findQuestionEntryById(
    activeDraft.questions,
    editingQuestionId,
  );
  const { index: drawerNodeIndex, question: drawerNodeQuestion } = findQuestionEntryById(
    activeDraft.questions,
    nodeDrawerQuestionId,
  );
  const { index: deleteIndex, question: deleteQuestion } = findQuestionEntryById(
    activeDraft.questions,
    deleteQuestionId,
  );
  const { index: colorIndex, question: colorQuestion } = findQuestionEntryById(
    activeDraft.questions,
    colorPickerQuestionId,
  );

  return {
    suspendShortcuts,
    pendingEdgeConfirm,
    setPendingEdgeConfirm,
    dismissEdgeConfirm: () => setPendingEdgeConfirm(null),
    editingQuestion,
    editingIndex,
    dismissEdit: () => setEditingQuestionId(null),
    drawerNodeQuestion,
    drawerNodeIndex,
    dismissNodeDrawer: () => setNodeDrawerQuestionId(null),
    deleteQuestion,
    deleteIndex,
    dismissDelete: () => setDeleteQuestionId(null),
    colorQuestion,
    colorIndex,
    dismissColorPicker: () => setColorPickerQuestionId(null),
    newWorkspaceConfirmOpen,
    setNewWorkspaceConfirmOpen,
    requestNewWorkspace: () => setNewWorkspaceConfirmOpen(true),
    confirmNewWorkspace,
    edgeColorsOpen,
    toggleEdgeColors: handleToggleEdgeColors,
    dismissEdgeColors: () => setEdgeColorsOpen(false),
    guideOpen,
    toggleGuide: () => setGuideOpen((prev) => !prev),
    closeGuide: () => setGuideOpen(false),
    pumlOpen,
    setPumlOpen,
    closeOverlayPanels,
    handleEditQuestion,
    handleDeleteQuestion,
    handleOpenColorPicker,
    spawnAndOpenNodeDrawer,
    handleSaveDrawerNode,
    confirmEdgeChange,
    handleDetachSingleEdge,
    handleDetachOutgoingEdges,
    handleSetStartQuestion,
    executeDeleteQuestion,
    handleBatchDeleteQuestions,
    handleBatchDetachEdges,
    handleMoveBoundaryNode,
    handlePatchEditingQuestion,
    handleConnectionAttempt,
    handleApplyPumlDraft,
  };
}
