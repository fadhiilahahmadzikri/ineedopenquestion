'use client';

import {
  ArrowLeftRightIcon,
  EyeIcon,
  FlagIcon,
  KeyboardIcon,
  LayoutGridIcon,
  MapIcon,
  Maximize2Icon,
  Minimize2Icon,
  PaletteIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  SquareIcon,
  Trash2Icon,
  Unlink2Icon,
} from 'lucide-react';
import type {
  FlowchartCanvasChromeMode,
  FlowchartNodeViewMode,
} from '@/shared/hotkeys';
import {
  FloatingContextMenu,
  FloatingContextMenuItem,
} from '@/shared/ui/floating-context-menu';
import type { SwapMenuState } from '../model/flowchart-workspace-decorations';
import type { FlowchartSourceHandle } from '../model/interview-flowchart';
import type { FlowchartCanvasContextMenuState } from '../model/use-flowchart-context-menu';

interface FlowchartCanvasContextMenuProps {
  swapMenu: SwapMenuState | null;
  contextMenu: FlowchartCanvasContextMenuState | null;
  isFlowPlaying: boolean;
  isFlowPaused?: boolean;
  nodeViewMode?: FlowchartNodeViewMode;
  canvasChromeMode?: FlowchartCanvasChromeMode;
  minimapOpen?: boolean;
  onConfirmSwap: () => void;
  onDismissSwap: () => void;
  onDismissContext: () => void;
  onDetachSingleEdge: (
    sourceId: string,
    sourceHandle: FlowchartSourceHandle,
    labelSummary: string,
  ) => void;
  onDetachNodeOutgoing: (questionId: string, orderNumber: number) => void;
  onSetStartQuestion: (questionId: string, orderNumber: number) => void;
  onEditQuestion: (questionId: string) => void;
  onOpenColorPicker: (questionId: string) => void;
  onDeleteQuestion: (questionId: string) => void;
  onSwapSelectedNodes?: (firstId: string, secondId: string) => void;
  onDeleteSelectedNodes?: () => void;
  onToggleFlowIt: () => void;
  onStopFlowIt?: () => void;
  onSpawnNodeAtPoint?: (centerPoint: { x: number; y: number }) => void;
  onToggleSimpleView?: () => void;
  onToggleCleanView?: () => void;
  onToggleMinimap?: () => void;
  onFitView?: () => void;
  onOpenShortcuts?: () => void;
}

/**
 * Unified right-click context and drop-swap menu overlay for Mode Flowchart nodes,
 * arrows, boundary pills, and empty studio canvas pane.
 */
export function FlowchartCanvasContextMenu({
  swapMenu,
  contextMenu,
  isFlowPlaying,
  isFlowPaused = false,
  nodeViewMode = 'standard',
  canvasChromeMode = 'full',
  minimapOpen = true,
  onConfirmSwap,
  onDismissSwap,
  onDismissContext,
  onDetachSingleEdge,
  onDetachNodeOutgoing,
  onSetStartQuestion,
  onEditQuestion,
  onOpenColorPicker,
  onDeleteQuestion,
  onSwapSelectedNodes,
  onDeleteSelectedNodes,
  onToggleFlowIt,
  onStopFlowIt,
  onSpawnNodeAtPoint,
  onToggleSimpleView,
  onToggleCleanView,
  onToggleMinimap,
  onFitView,
  onOpenShortcuts,
}: FlowchartCanvasContextMenuProps) {
  if (swapMenu) {
    return (
      <FloatingContextMenu
        open
        x={swapMenu.x}
        y={swapMenu.y}
        title="Tukar Urutan"
        ariaLabel="Menu tukar urutan pertanyaan"
        onDismiss={onDismissSwap}
      >
        <FloatingContextMenuItem
          autoFocus
          icon={<ArrowLeftRightIcon className="size-3.5 text-sky-400" aria-hidden="true" />}
          label={`Tukar urutan #${swapMenu.sourceOrder} & #${swapMenu.targetOrder}`}
          onSelect={onConfirmSwap}
        />
      </FloatingContextMenu>
    );
  }

  if (!contextMenu) return null;

  if (contextMenu.kind === 'edge') {
    return (
      <FloatingContextMenu
        open
        x={contextMenu.x}
        y={contextMenu.y}
        title="Jalur Panah"
        subtitle={contextMenu.labelSummary}
        ariaLabel="Menu konteks jalur panah"
        onDismiss={onDismissContext}
      >
        <FloatingContextMenuItem
          autoFocus
          tone="destructive"
          icon={<Unlink2Icon className="size-3.5" aria-hidden="true" />}
          label="Hapus Jalur"
          description="Putuskan panah tanpa menghapus node"
          onSelect={() => {
            onDetachSingleEdge(
              contextMenu.sourceId,
              contextMenu.sourceHandle,
              contextMenu.labelSummary,
            );
            onDismissContext();
          }}
        />
        {canvasChromeMode === 'clean' ? (
          <FloatingContextMenuItem
            icon={<Minimize2Icon className="size-3.5" aria-hidden="true" />}
            label="Keluar Mode Clean"
            onSelect={() => {
              onToggleCleanView?.();
              onDismissContext();
            }}
          />
        ) : null}
      </FloatingContextMenu>
    );
  }

  if (contextMenu.kind === 'selection') {
    const canSwapExactTwo =
      contextMenu.questionIds.length === 2 && Boolean(onSwapSelectedNodes);
    const firstOrder = contextMenu.orderNumbers[0] ?? 1;
    const secondOrder = contextMenu.orderNumbers[1] ?? 2;
    const orderSummary = contextMenu.orderNumbers.map((num) => `#${num}`).join(' & ');

    return (
      <FloatingContextMenu
        open
        x={contextMenu.x}
        y={contextMenu.y}
        title={`${contextMenu.questionIds.length} Node Terpilih`}
        subtitle={`Pertanyaan ${orderSummary}`}
        ariaLabel="Menu seleksi node flowchart"
        onDismiss={onDismissContext}
      >
        {canSwapExactTwo ? (
          <FloatingContextMenuItem
            autoFocus
            icon={<ArrowLeftRightIcon className="size-3.5 text-sky-400" aria-hidden="true" />}
            label={`Tukar Urutan & Posisi (#${firstOrder} & #${secondOrder})`}
            description="Tukar nomor, alur jalur, dan koordinat kedua node"
            onSelect={() => {
              onSwapSelectedNodes?.(contextMenu.questionIds[0]!, contextMenu.questionIds[1]!);
              onDismissContext();
            }}
          />
        ) : (
          <FloatingContextMenuItem
            disabled
            icon={<ArrowLeftRightIcon className="size-3.5" aria-hidden="true" />}
            label="Tukar Urutan (Pilih 2 node)"
            description="Seleksi tepat 2 pertanyaan untuk swap"
            onSelect={onDismissContext}
          />
        )}
        {onDeleteSelectedNodes ? (
          <FloatingContextMenuItem
            tone="destructive"
            disabled={!contextMenu.canDelete}
            icon={<Trash2Icon className="size-3.5" aria-hidden="true" />}
            label={`Hapus ${contextMenu.questionIds.length} Pertanyaan`}
            description={
              contextMenu.canDelete
                ? 'Hapus seluruh node terpilih tanpa menyambung otomatis'
                : 'Minimal harus menyisakan 1 pertanyaan'
            }
            onSelect={() => {
              onDeleteSelectedNodes();
              onDismissContext();
            }}
          />
        ) : null}
        {canvasChromeMode === 'clean' ? (
          <FloatingContextMenuItem
            icon={<Minimize2Icon className="size-3.5" aria-hidden="true" />}
            label="Keluar dari Mode Clean"
            onSelect={() => {
              onToggleCleanView?.();
              onDismissContext();
            }}
          />
        ) : null}
      </FloatingContextMenu>
    );
  }

  if (contextMenu.kind === 'pane') {
    return (
      <FloatingContextMenu
        open
        x={contextMenu.x}
        y={contextMenu.y}
        title="Menu Kanvas"
        subtitle="Tampilan, navigasi & pintasan studio"
        ariaLabel="Menu konteks kanvas flowchart"
        onDismiss={onDismissContext}
      >
        <FloatingContextMenuItem
          autoFocus
          icon={<PlusIcon className="size-3.5 text-sky-400" aria-hidden="true" />}
          label="Tambah Node di Sini"
          onSelect={() => {
            onSpawnNodeAtPoint?.(contextMenu.flowPosition);
            onDismissContext();
          }}
        />
        <FloatingContextMenuItem
          icon={<EyeIcon className="size-3.5" aria-hidden="true" />}
          label={
            nodeViewMode === 'simple'
              ? 'Keluar dari Mode Simple'
              : 'Mode Simple (Teks Penuh)'
          }
          description={nodeViewMode === 'simple' ? 'Tampilkan nomor & label node' : 'Hapus nomor & label suara'}
          onSelect={() => {
            onToggleSimpleView?.();
            onDismissContext();
          }}
        />
        <FloatingContextMenuItem
          icon={
            canvasChromeMode === 'clean' ? (
              <Minimize2Icon className="size-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Maximize2Icon className="size-3.5" aria-hidden="true" />
            )
          }
          label={
            canvasChromeMode === 'clean'
              ? 'Keluar dari Mode Clean'
              : 'Mode Clean (Kanvas Saja)'
          }
          description={
            canvasChromeMode === 'clean' ? 'Tampilkan bilah alat kembali' : 'Sembunyikan toolbar'
          }
          onSelect={() => {
            onToggleCleanView?.();
            onDismissContext();
          }}
        />
        <FloatingContextMenuItem
          icon={<MapIcon className="size-3.5" aria-hidden="true" />}
          label={minimapOpen ? 'Sembunyikan Peta Kanvas' : 'Tampilkan Peta Kanvas'}
          onSelect={() => {
            onToggleMinimap?.();
            onDismissContext();
          }}
        />
        <FloatingContextMenuItem
          icon={<LayoutGridIcon className="size-3.5" aria-hidden="true" />}
          label="Paskan Diagram ke Layar"
          onSelect={() => {
            onFitView?.();
            onDismissContext();
          }}
        />
        <FloatingContextMenuItem
          icon={<KeyboardIcon className="size-3.5" aria-hidden="true" />}
          label="Pintasan Keyboard"
          onSelect={() => {
            onDismissContext();
            onOpenShortcuts?.();
          }}
        />
      </FloatingContextMenu>
    );
  }

  if (contextMenu.kind === 'start') {
    return (
      <FloatingContextMenu
        open
        x={contextMenu.x}
        y={contextMenu.y}
        title="Titik Mulai"
        subtitle="Kontrol awal alur wawancara"
        ariaLabel="Menu konteks titik mulai"
        onDismiss={onDismissContext}
      >
        <FloatingContextMenuItem
          autoFocus
          icon={
            isFlowPlaying ? (
              <PauseIcon className="size-3.5 fill-current text-amber-500" aria-hidden="true" />
            ) : (
              <PlayIcon className="size-3.5 fill-current text-sky-500" aria-hidden="true" />
            )
          }
          label={
            isFlowPlaying
              ? 'Jeda Simulasi Alur'
              : isFlowPaused
                ? 'Lanjutkan Simulasi Alur'
                : 'Putar Simulasi Alur (Flow It)'
          }
          onSelect={() => {
            onToggleFlowIt();
            onDismissContext();
          }}
        />
        {(isFlowPlaying || isFlowPaused) && onStopFlowIt ? (
          <FloatingContextMenuItem
            tone="destructive"
            icon={<SquareIcon className="size-3.5 fill-current" aria-hidden="true" />}
            label="Hentikan & Ulang dari Awal"
            onSelect={() => {
              onStopFlowIt();
              onDismissContext();
            }}
          />
        ) : null}
        {contextMenu.hasOutgoing ? (
          <FloatingContextMenuItem
            tone="destructive"
            icon={<Unlink2Icon className="size-3.5" aria-hidden="true" />}
            label="Putus Jalur Mulai"
            onSelect={() => {
              onDetachSingleEdge('__start__', 'start', 'Mulai');
              onDismissContext();
            }}
          />
        ) : null}
        {canvasChromeMode === 'clean' ? (
          <FloatingContextMenuItem
            icon={<Minimize2Icon className="size-3.5" aria-hidden="true" />}
            label="Keluar Mode Clean"
            onSelect={() => {
              onToggleCleanView?.();
              onDismissContext();
            }}
          />
        ) : null}
      </FloatingContextMenu>
    );
  }

  return (
    <FloatingContextMenu
      open
      x={contextMenu.x}
      y={contextMenu.y}
      title={`Pertanyaan #${contextMenu.orderNumber}`}
      subtitle={`ID: ${contextMenu.questionId}`}
      ariaLabel={`Menu konteks pertanyaan #${contextMenu.orderNumber}`}
      onDismiss={onDismissContext}
    >
      <FloatingContextMenuItem
        autoFocus
        icon={<PencilIcon className="size-3.5" aria-hidden="true" />}
        label="Edit Pertanyaan"
        onSelect={() => {
          onEditQuestion(contextMenu.questionId);
          onDismissContext();
        }}
      />
      <FloatingContextMenuItem
        icon={<PaletteIcon className="size-3.5" aria-hidden="true" />}
        label="Ubah Warna Node"
        onSelect={() => {
          onOpenColorPicker(contextMenu.questionId);
          onDismissContext();
        }}
      />
      {!contextMenu.isStart ? (
        <FloatingContextMenuItem
          icon={<FlagIcon className="size-3.5" aria-hidden="true" />}
          label="Jadikan Pertanyaan Pertama"
          onSelect={() => {
            onSetStartQuestion(contextMenu.questionId, contextMenu.orderNumber);
            onDismissContext();
          }}
        />
      ) : null}
      {contextMenu.hasOutgoing ? (
        <FloatingContextMenuItem
          icon={<Unlink2Icon className="size-3.5" aria-hidden="true" />}
          label="Putus Semua Jalur Keluar"
          onSelect={() => {
            onDetachNodeOutgoing(contextMenu.questionId, contextMenu.orderNumber);
            onDismissContext();
          }}
        />
      ) : null}
      <FloatingContextMenuItem
        tone="destructive"
        disabled={!contextMenu.canDelete}
        icon={<Trash2Icon className="size-3.5" aria-hidden="true" />}
        label="Hapus Pertanyaan"
        description={contextMenu.canDelete ? 'Jalur masuk akan ikut terputus' : 'Minimal 1 pertanyaan'}
        onSelect={() => {
          onDeleteQuestion(contextMenu.questionId);
          onDismissContext();
        }}
      />
      {canvasChromeMode === 'clean' ? (
        <FloatingContextMenuItem
          icon={<Minimize2Icon className="size-3.5" aria-hidden="true" />}
          label="Keluar Mode Clean"
          onSelect={() => {
            onToggleCleanView?.();
            onDismissContext();
          }}
        />
      ) : null}
    </FloatingContextMenu>
  );
}
