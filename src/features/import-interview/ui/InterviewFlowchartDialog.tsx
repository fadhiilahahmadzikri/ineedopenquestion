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
  ArrowLeftRightIcon,
  DownloadIcon,
  FileCode2Icon,
  ImageIcon,
  LayoutGridIcon,
  XIcon,
} from 'lucide-react';
import { toast } from 'sonner';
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
import { type InterviewBuilderDraft } from '../model/builder';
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
import { FlowchartPumlDialog } from './FlowchartPumlDialog';
import { FLOWCHART_NODE_TYPES } from './FlowchartQuestionNode';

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
  draft: InterviewBuilderDraft;
  onApplyDraft: (nextDraft: InterviewBuilderDraft) => void;
}

function FlowchartCanvasWorkspace({
  draft,
  onApplyDraft,
}: {
  draft: InterviewBuilderDraft;
  onApplyDraft: (nextDraft: InterviewBuilderDraft) => void;
}) {
  const reactFlow = useReactFlow<FlowchartNode, FlowchartEdge>();
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const preservedPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const dragOriginRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [swapMenu, setSwapMenu] = useState<SwapContextMenuState | null>(null);
  const [pendingEdgeConfirm, setPendingEdgeConfirm] = useState<{
    change: PendingEdgeChange;
    description: string;
  } | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [pumlOpen, setPumlOpen] = useState(false);

  const [{ nodes: initialNodes, edges: initialEdges }] = useState(() =>
    buildFlowchartGraph(draft),
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowchartNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowchartEdge>(initialEdges);

  useEffect(() => {
    const fresh = buildFlowchartGraph(draft, preservedPositionsRef.current);
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
  }, [draft, setEdges, setNodes]);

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

  const decoratedNodes = useMemo(
    () =>
      nodes.map((node) => {
        if (node.type !== 'question') return node;
        const isDropTarget = dropTargetId === node.id;
        if (Boolean(node.data.isDropTarget) === isDropTarget) return node;
        return {
          ...node,
          data: {
            ...node.data,
            isDropTarget,
          },
        };
      }),
    [dropTargetId, nodes],
  );

  const handleAutoLayout = useCallback(() => {
    preservedPositionsRef.current.clear();
    setDropTargetId(null);
    setSwapMenu(null);
    const fresh = buildFlowchartGraph(draft);
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
    requestAnimationFrame(() => {
      void reactFlow.fitView({ padding: 0.18, duration: 220 });
    });
  }, [draft, reactFlow, setEdges, setNodes]);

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

  const handleReconnect = useCallback(
    (_oldEdge: Edge, newConnection: Connection) => {
      handleConnectionAttempt(newConnection);
    },
    [handleConnectionAttempt],
  );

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
      const clientX =
        'clientX' in event ? event.clientX : touch?.clientX;
      const clientY =
        'clientY' in event ? event.clientY : touch?.clientY;
      const pointerX =
        clientX !== undefined && rect ? clientX - rect.left : (rect?.width ?? 640) / 2;
      const pointerY =
        clientY !== undefined && rect ? clientY - rect.top : (rect?.height ?? 420) / 2;

      const clampedX = Math.max(16, Math.min(pointerX, (rect?.width ?? 640) - 248));
      const clampedY = Math.max(16, Math.min(pointerY, (rect?.height ?? 420) - 136));

      setSwapMenu({
        sourceId: draggedNode.id,
        sourceOrder: draggedNode.data.orderNumber,
        targetId: candidate.id,
        targetOrder: candidate.data.orderNumber,
        x: clampedX,
        y: clampedY,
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

  function handleDownloadSvg() {
    downloadFlowchartSvg(
      decoratedNodes,
      edges,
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
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3 pr-12 sm:px-5">
        <div className="min-w-0">
          <DialogTitle className="text-base">Mode Flowchart</DialogTitle>
          <DialogDescription className="text-xs">
            Tarik kabel antar node untuk mengubah alur, atau seret satu pertanyaan ke atas pertanyaan
            lain untuk menukar urutan.
          </DialogDescription>
        </div>

        <div className="flex items-center gap-2">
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
          edges={edges}
          nodeTypes={FLOWCHART_NODE_TYPES}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={handleConnectionAttempt}
          onReconnect={handleReconnect}
          onNodeDragStart={handleNodeDragStart}
          onNodeDrag={handleNodeDrag}
          onNodeDragStop={handleNodeDragStop}
          onPaneClick={() => setSwapMenu(null)}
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
  draft,
  onApplyDraft,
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
              <FlowchartCanvasWorkspace draft={draft} onApplyDraft={onApplyDraft} />
            </ReactFlowProvider>
          </TooltipProvider>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
