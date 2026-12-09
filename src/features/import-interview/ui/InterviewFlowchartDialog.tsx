'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type OnNodeDrag,
} from '@xyflow/react';
import {
  ActivityIcon,
  ArrowLeftRightIcon,
  DownloadIcon,
  FileCode2Icon,
  ImageIcon,
  LayoutGridIcon,
  XIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { triggerJsonDownload } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Spinner } from '@/shared/ui/spinner';
import { TooltipProvider } from '@/shared/ui/tooltip';
import {
  downloadFlowchartPng,
  downloadFlowchartSvg,
} from '../lib/export-flowchart-image';
import {
  formatQuestionTargetLabel,
  patchBuilderQuestionAtIndex,
  removeBuilderQuestionAtIndex,
  type InterviewBuilderDraft,
} from '../model/builder';
import {
  buildFlowchartGraph,
  type FlowchartEdge,
  type FlowchartNode,
} from '../model/interview-flowchart';
import {
  applyFlowchartEdgeChange,
  findOverlappingQuestionNode,
  swapQuestionsOrder,
  validateFlowchartConnection,
  type PendingEdgeChange,
} from '../model/interview-flowchart-mutations';
import { useFlowchartEdgeInteractions } from '../model/use-flowchart-edge-interactions';
import { FLOWCHART_EDGE_TYPES, FlowchartLivePullOverlay } from './FlowchartEdge';
import { FlowchartPumlDialog } from './FlowchartPumlDialog';
import { FLOWCHART_NODE_TYPES } from './FlowchartQuestionNode';
import { QuestionEditorDialog } from './QuestionEditorDialog';

interface SwapContextMenuState {
  sourceId: string;
  sourceOrder: number;
  targetId: string;
  targetOrder: number;
  x: number;
  y: number;
}

interface InterviewFlowchartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interviewId?: string;
  draft: InterviewBuilderDraft;
  onApplyDraft: (nextDraft: InterviewBuilderDraft) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

function FlowchartCanvasWorkspace({
  interviewId,
  draft,
  onApplyDraft,
  getError,
  onTouchField,
}: {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  onApplyDraft: (nextDraft: InterviewBuilderDraft) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}) {
  const reactFlow = useReactFlow<FlowchartNode, FlowchartEdge>();
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const preservedPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const dragOriginRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const [animatedEdges, setAnimatedEdges] = useState(true);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [swapMenu, setSwapMenu] = useState<SwapContextMenuState | null>(null);
  const [pendingEdgeConfirm, setPendingEdgeConfirm] = useState<{
    change: PendingEdgeChange;
    description: string;
  } | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [deleteQuestionId, setDeleteQuestionId] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [pumlOpen, setPumlOpen] = useState(false);

  const [{ nodes: initialNodes, edges: initialEdges }] = useState(() =>
    buildFlowchartGraph(draft, undefined, { animatedEdges: true }),
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowchartNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowchartEdge>(initialEdges);

  useEffect(() => {
    const fresh = buildFlowchartGraph(draft, preservedPositionsRef.current, { animatedEdges });
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
  }, [animatedEdges, draft, setEdges, setNodes]);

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
      const check = validateFlowchartConnection(draft, connection);
      if (!check.ok) {
        toast.error(check.reason);
        return;
      }
      setSwapMenu(null);
      setPendingEdgeConfirm({
        change: check.change,
        description: check.description,
      });
    },
    [draft],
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
    setEditingQuestionId(questionId);
  }, []);

  const handleDeleteQuestion = useCallback(
    (questionId: string) => {
      if (draft.questions.length <= 1) {
        toast.error('Minimal harus tersisa 1 pertanyaan dalam wawancara.');
        return;
      }
      setSwapMenu(null);
      setDeleteQuestionId(questionId);
    },
    [draft.questions.length],
  );

  const decoratedNodes = useMemo(
    () =>
      nodes.map((node) => {
        const isConnectTarget = edgeUx.connectHoverNodeId === node.id;
        if (node.type === 'boundary') {
          if (Boolean(node.data.isConnectTarget) === isConnectTarget) return node;
          return {
            ...node,
            data: { ...node.data, isConnectTarget },
          };
        }
        const isDropTarget = dropTargetId === node.id;
        return {
          ...node,
          data: {
            ...node.data,
            isDropTarget,
            isConnectTarget,
            onEditQuestion: handleEditQuestion,
            onDeleteQuestion: handleDeleteQuestion,
          },
        };
      }),
    [
      dropTargetId,
      edgeUx.connectHoverNodeId,
      handleDeleteQuestion,
      handleEditQuestion,
      nodes,
    ],
  );

  const decoratedEdges = useMemo(() => {
    const activeHoverId = edgeUx.hoveredEdgeId;
    return edges.map((edge) => {
      const isHovered = activeHoverId === edge.id;
      const isDimmed = activeHoverId !== null && !isHovered && !edge.selected;
      return {
        ...edge,
        zIndex: isHovered || edge.selected ? 1000 : 1,
        animated: animatedEdges && !edge.data?.disabled,
        data: {
          ...edge.data!,
          isHovered,
          isDimmed,
          onStartTargetPull: edgeUx.startEdgeTargetPull,
        },
      };
    });
  }, [animatedEdges, edgeUx.hoveredEdgeId, edgeUx.startEdgeTargetPull, edges]);

  const handleAutoLayout = useCallback(() => {
    preservedPositionsRef.current.clear();
    setDropTargetId(null);
    setSwapMenu(null);
    const fresh = buildFlowchartGraph(draft, undefined, { animatedEdges });
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
    requestAnimationFrame(() => {
      void reactFlow.fitView({ padding: 0.18, duration: 220 });
    });
  }, [animatedEdges, draft, reactFlow, setEdges, setNodes]);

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

      const rect = canvasWrapperRef.current?.getBoundingClientRect();
      const touch = 'changedTouches' in event ? event.changedTouches[0] : undefined;
      const clientX = 'clientX' in event ? event.clientX : touch?.clientX;
      const clientY = 'clientY' in event ? event.clientY : touch?.clientY;
      const pointerX =
        clientX !== undefined && rect ? clientX - rect.left : (rect?.width ?? 640) / 2;
      const pointerY =
        clientY !== undefined && rect ? clientY - rect.top : (rect?.height ?? 420) / 2;

      setSwapMenu({
        sourceId: draggedNode.id,
        sourceOrder: draggedNode.data.orderNumber,
        targetId: candidate.id,
        targetOrder: candidate.data.orderNumber,
        x: Math.max(16, Math.min(pointerX, (rect?.width ?? 640) - 248)),
        y: Math.max(16, Math.min(pointerY, (rect?.height ?? 420) - 136)),
      });
    },
    [nodes, setNodes],
  );

  function confirmSwapOrder() {
    if (!swapMenu) return;
    const { sourceId, targetId, sourceOrder, targetOrder } = swapMenu;
    preservedPositionsRef.current.clear();
    onApplyDraft({
      ...draft,
      questions: swapQuestionsOrder(draft.questions, sourceId, targetId),
    });
    setSwapMenu(null);
    toast.success(`Urutan pertanyaan #${sourceOrder} dan #${targetOrder} ditukar.`);
  }

  function confirmEdgeChange() {
    if (!pendingEdgeConfirm) return;
    onApplyDraft(applyFlowchartEdgeChange(draft, pendingEdgeConfirm.change));
    setPendingEdgeConfirm(null);
    toast.success('Alur pertanyaan diperbarui.');
  }

  function executeDeleteQuestion(withBackup = false) {
    if (!deleteQuestionId) return;
    const idx = draft.questions.findIndex((q) => q.id === deleteQuestionId);
    if (idx === -1 || draft.questions.length <= 1) {
      setDeleteQuestionId(null);
      return;
    }
    const target = draft.questions[idx]!;
    if (withBackup) {
      triggerJsonDownload(target, `backup-pertanyaan-${target.id}.json`);
    }
    if (editingQuestionId === target.id) setEditingQuestionId(null);
    setDeleteQuestionId(null);
    onApplyDraft(removeBuilderQuestionAtIndex(draft, idx));
    toast.success(`Pertanyaan #${idx + 1} dihapus dari alur.`);
  }

  function handleDownloadSvg() {
    downloadFlowchartSvg(
      decoratedNodes,
      decoratedEdges,
      draft.slug || draft.title || 'wawancara',
      draft.title || 'Flowchart Wawancara',
    );
    toast.success('Flowchart SVG berhasil diunduh.');
  }

  async function handleDownloadPng() {
    setExportingPng(true);
    try {
      await downloadFlowchartPng(
        decoratedNodes,
        decoratedEdges,
        draft.slug || draft.title || 'wawancara',
        draft.title || 'Flowchart Wawancara',
      );
      toast.success('Flowchart PNG berhasil diunduh.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengekspor flowchart PNG.');
    } finally {
      setExportingPng(false);
    }
  }

  const editingIndex = editingQuestionId
    ? draft.questions.findIndex((q) => q.id === editingQuestionId)
    : -1;
  const editingQuestion = editingIndex >= 0 ? (draft.questions[editingIndex] ?? null) : null;

  const deleteIndex = deleteQuestionId
    ? draft.questions.findIndex((q) => q.id === deleteQuestionId)
    : -1;
  const deleteQuestion = deleteIndex >= 0 ? (draft.questions[deleteIndex] ?? null) : null;

  return (
    <>
      <div className="flex flex-col gap-3 border-b border-border/60 px-4 py-3 pr-12 sm:px-5 md:flex-row md:flex-nowrap md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-base">Mode Flowchart</DialogTitle>
          <DialogDescription className="truncate text-xs">
            Atur alur dan urutan pertanyaan secara visual.
          </DialogDescription>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-nowrap">
          <Button
            type="button"
            variant={animatedEdges ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={animatedEdges}
            className="min-w-[122px] justify-center"
            onClick={() => setAnimatedEdges((prev) => !prev)}
          >
            <ActivityIcon data-icon="inline-start" aria-hidden="true" />
            {animatedEdges ? 'Tali: Animasi' : 'Tali: Solid'}
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={() => setPumlOpen(true)}>
            <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
            Kode PUML
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={handleAutoLayout}>
            <LayoutGridIcon data-icon="inline-start" aria-hidden="true" />
            Rapikan
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button type="button" variant="outline" size="sm" disabled={exportingPng}>
                  {exportingPng ? (
                    <Spinner data-icon="inline-start" aria-hidden="true" />
                  ) : (
                    <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                  )}
                  Unduh
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem disabled={exportingPng} onClick={() => void handleDownloadPng()}>
                <ImageIcon aria-hidden="true" />
                Unduh PNG
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDownloadSvg}>
                <DownloadIcon aria-hidden="true" />
                Unduh SVG
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div
        ref={canvasWrapperRef}
        className="oq-workflow-flow oq-flowchart-canvas relative min-h-0 flex-1 overflow-hidden bg-[#070a12]"
      >
        <div
          aria-hidden="true"
          className="oq-flow-animated-dots pointer-events-none absolute inset-0"
        />

        <ReactFlow
          nodes={decoratedNodes}
          edges={decoratedEdges}
          nodeTypes={FLOWCHART_NODE_TYPES}
          edgeTypes={FLOWCHART_EDGE_TYPES}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={handleConnect}
          onConnectStart={edgeUx.handleConnectStart}
          onConnectEnd={edgeUx.handleConnectEnd}
          onReconnect={handleReconnect}
          onEdgeMouseEnter={edgeUx.handleEdgeMouseEnter}
          onEdgeMouseLeave={edgeUx.handleEdgeMouseLeave}
          onNodeDragStart={handleNodeDragStart}
          onNodeDrag={handleNodeDrag}
          onNodeDragStop={handleNodeDragStop}
          onPaneClick={() => setSwapMenu(null)}
          connectionRadius={44}
          reconnectRadius={28}
          panOnDrag={!edgeUx.cablePull}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.25}
          maxZoom={1.6}
          nodesDraggable
          nodesConnectable
          edgesReconnectable
          proOptions={{ hideAttribution: true }}
        >
          <Controls position="bottom-left" showInteractive={false} />
          <FlowchartLivePullOverlay cablePull={edgeUx.cablePull} />
        </ReactFlow>

        {swapMenu ? (
          <div
            role="menu"
            aria-label="Menu tukar urutan pertanyaan"
            style={{ left: swapMenu.x, top: swapMenu.y }}
            className="absolute z-30 w-56 rounded-xl bg-popover p-1.5 text-popover-foreground shadow-lg ring-1 ring-border/90"
          >
            <p className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              Switch Question
            </p>
            <button
              type="button"
              role="menuitem"
              autoFocus
              onClick={confirmSwapOrder}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            >
              <ArrowLeftRightIcon className="size-3.5 text-sky-400" aria-hidden="true" />
              Tukar urutan #{swapMenu.sourceOrder} &amp; #{swapMenu.targetOrder}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => setSwapMenu(null)}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:bg-accent focus-visible:outline-none"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
              Batal
            </button>
          </div>
        ) : null}
      </div>

      <ConfirmActionDialog
        open={pendingEdgeConfirm !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingEdgeConfirm(null);
        }}
        title="Ubah alur pertanyaan?"
        description={pendingEdgeConfirm?.description}
        confirmLabel="Ya, Ubah Alur"
        onConfirm={confirmEdgeChange}
      />

      <ConfirmActionDialog
        open={deleteQuestion !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleteQuestionId(null);
        }}
        title="Hapus pertanyaan ini?"
        description={
          deleteQuestion
            ? `Pertanyaan "${deleteQuestion.prompt.trim() || `#${deleteIndex + 1}`}" akan dihapus dan alur pertanyaan di sekitarnya otomatis disesuaikan.`
            : undefined
        }
        confirmLabel="Hapus"
        variant="destructive"
        backupAction={{
          label: 'Backup & Hapus',
          onConfirmWithBackup: () => executeDeleteQuestion(true),
        }}
        onConfirm={() => executeDeleteQuestion(false)}
      />

      <QuestionEditorDialog
        key={editingQuestion?.id ?? 'flowchart-editor-closed'}
        open={editingQuestion !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setEditingQuestionId(null);
        }}
        interviewId={interviewId}
        locale={draft.locale}
        question={editingQuestion}
        index={editingIndex}
        questions={draft.questions}
        targetLabel={(targetId) => formatQuestionTargetLabel(draft.questions, targetId)}
        onPatch={(patch) => {
          if (editingIndex < 0) return;
          onApplyDraft({
            ...draft,
            questions: patchBuilderQuestionAtIndex(draft.questions, editingIndex, patch),
          });
        }}
        getError={getError}
        onTouchField={onTouchField}
      />

      <FlowchartPumlDialog
        open={pumlOpen}
        onOpenChange={setPumlOpen}
        draft={draft}
        onApplyReconciledDraft={(nextDraft) => {
          preservedPositionsRef.current.clear();
          onApplyDraft(nextDraft);
          requestAnimationFrame(() => {
            void reactFlow.fitView({ padding: 0.18, duration: 220 });
          });
        }}
      />
    </>
  );
}

/**
 * Full-canvas interactive flowchart modal synchronized with live InterviewBuilderDraft state.
 */
export function InterviewFlowchartDialog({
  open,
  onOpenChange,
  interviewId,
  draft,
  onApplyDraft,
  getError,
  onTouchField,
}: InterviewFlowchartDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        flush
        className="h-[88dvh] w-[calc(100%-2rem)] max-w-6xl sm:max-w-6xl"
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
                draft={draft}
                onApplyDraft={onApplyDraft}
                getError={getError}
                onTouchField={onTouchField}
              />
            </ReactFlowProvider>
          </TooltipProvider>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
