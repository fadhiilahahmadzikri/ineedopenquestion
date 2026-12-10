'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { triggerJsonDownload } from '@/shared/lib/utils';
import type { BuilderQuestion, InterviewBuilderDraft } from './builder';
import type {
  FlowchartHistoryActionMeta,
  FlowchartWorkspaceSnapshot,
} from './flowchart-diff';
import { computeArrangedFlowchartLayout } from './flowchart-layout-engine';
import {
  appendVisualNodeToSnapshot,
  buildBlankWorkspaceSnapshot,
  patchSnapshotQuestionById,
  removeSnapshotQuestionById,
  type CreateVisualNodeInput,
} from './flowchart-workspace-actions';
import { findQuestionEntryById } from './flowchart-workspace-decorations';
import {
  applyFlowchartEdgeChange,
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
 * Coordinates Flowchart modal/drawer sub-UI triggers (create node drawer, question editor,
 * blank workspace reset, delete backup, PUML sync, edge/node color panels, and edge confirm).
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
  const [nodeCreatorOpen, setNodeCreatorOpen] = useState(false);
  const [newWorkspaceConfirmOpen, setNewWorkspaceConfirmOpen] = useState(false);
  const [deleteQuestionId, setDeleteQuestionId] = useState<string | null>(null);
  const [colorPickerQuestionId, setColorPickerQuestionId] = useState<string | null>(null);
  const [edgeColorsOpen, setEdgeColorsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);
  const [pumlOpen, setPumlOpen] = useState(false);

  const suspendShortcuts = Boolean(
    pendingEdgeConfirm ||
      deleteQuestionId ||
      editingQuestionId ||
      nodeCreatorOpen ||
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

  const handleCreateVisualNode = useCallback(
    (input: CreateVisualNodeInput) => {
      let createdId = '';
      setTransitionMode('undo-redo');
      commitSnapshot(
        (curr) => {
          const res = appendVisualNodeToSnapshot(curr, input);
          createdId = res.createdId;
          return res.snapshot;
        },
        {
          actionLabel: `Tambah pertanyaan (${input.prompt.trim().slice(0, 22)})`,
          kind: 'question',
        },
      );
      setNodeCreatorOpen(false);
      toast.success('Node pertanyaan ditambahkan ke flowchart.');
      requestAnimationFrame(() => {
        if (createdId) onFocusNode(createdId);
      });
    },
    [commitSnapshot, onFocusNode, setTransitionMode],
  );

  const confirmNewWorkspace = useCallback(
    (customTitle?: string) => {
      resetDragMenuState();
      setEditingQuestionId(null);
      setColorPickerQuestionId(null);
      setTransitionMode('rearrange-stagger');
      commitSnapshot(
        () => buildBlankWorkspaceSnapshot(customTitle),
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
      if (colorPickerQuestionId === target.id) setColorPickerQuestionId(null);
      setDeleteQuestionId(null);
      commitSnapshot(
        (curr) => removeSnapshotQuestionById(curr, target.id)?.snapshot ?? curr,
        { actionLabel: `Hapus pertanyaan (${target.id})`, kind: 'question' },
      );
      toast.success('Pertanyaan dihapus dari alur.');
    },
    [activeDraft.questions, colorPickerQuestionId, commitSnapshot, deleteQuestionId, editingQuestionId],
  );

  const handlePatchEditingQuestion = useCallback(
    (patch: Partial<BuilderQuestion>) => {
      if (!editingQuestionId) return;
      commitSnapshot(
        (curr) => patchSnapshotQuestionById(curr, editingQuestionId, patch),
        { actionLabel: `Edit pertanyaan (${editingQuestionId})`, kind: 'question' },
      );
    },
    [commitSnapshot, editingQuestionId],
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
        { actionLabel: 'Rekonsiliasi kode PUML', kind: 'question' },
      );
      requestAnimationFrame(() => onFitView(240));
    },
    [commitSnapshot, onFitView, resetDragMenuState, setTransitionMode],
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

  return {
    suspendShortcuts,
    pendingEdgeConfirm,
    setPendingEdgeConfirm,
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
    nodeCreatorOpen,
    setNodeCreatorOpen,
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
    handleCreateVisualNode,
    confirmEdgeChange,
    executeDeleteQuestion,
    handlePatchEditingQuestion,
    handleApplyPumlDraft,
  };
}
