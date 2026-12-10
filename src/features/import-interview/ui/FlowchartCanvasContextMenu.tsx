'use client';

import {
  ArrowLeftRightIcon,
  FlagIcon,
  PaletteIcon,
  PencilIcon,
  PlayIcon,
  SquareIcon,
  Trash2Icon,
  Unlink2Icon,
} from 'lucide-react';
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
  onToggleFlowIt: () => void;
}

/**
 * Unified right-click context and drop-swap menu overlay for Mode Flowchart nodes and arrows.
 */
export function FlowchartCanvasContextMenu({
  swapMenu,
  contextMenu,
  isFlowPlaying,
  onConfirmSwap,
  onDismissSwap,
  onDismissContext,
  onDetachSingleEdge,
  onDetachNodeOutgoing,
  onSetStartQuestion,
  onEditQuestion,
  onOpenColorPicker,
  onDeleteQuestion,
  onToggleFlowIt,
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
              <SquareIcon className="size-3.5 fill-current text-rose-500" aria-hidden="true" />
            ) : (
              <PlayIcon className="size-3.5 fill-current text-sky-500" aria-hidden="true" />
            )
          }
          label={isFlowPlaying ? 'Hentikan Flow It' : 'Putar Simulasi Alur (Flow It)'}
          onSelect={() => {
            onToggleFlowIt();
            onDismissContext();
          }}
        />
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
    </FloatingContextMenu>
  );
}
