'use client';

import { useRef, type ReactNode } from 'react';
import { useLongPress } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { TableRow } from '@/shared/ui/table';
import { useOptionalHoldDistortionStage } from './HoldDistortionOverlay';

interface HoldDistortionTableRowProps {
  rowId: string;
  selectionMode: boolean;
  selectable?: boolean;
  isSelected: boolean;
  longPressEnabled: boolean;
  onEnterSelectionMode?: (rowId: string) => void;
  onToggleSelect?: (rowId: string) => void;
  children: ReactNode;
}

/**
 * Shared table row supporting tactile long-press distortion waves to enter bulk selection
 * mode and click-to-toggle selection while active.
 */
export function HoldDistortionTableRow({
  rowId,
  selectionMode,
  selectable = true,
  isSelected,
  longPressEnabled,
  onEnterSelectionMode,
  onToggleSelect,
  children,
}: HoldDistortionTableRowProps) {
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const stageBridge = useOptionalHoldDistortionStage();
  const canHold = selectable && longPressEnabled && !selectionMode;
  const longPress = useLongPress({
    disabled: !canHold,
    targetRef: rowRef,
    sourceId: rowId,
    stageBridge,
    onLongPress: () => onEnterSelectionMode?.(rowId),
  });

  return (
    <TableRow
      ref={rowRef}
      data-selected={isSelected || undefined}
      data-state={isSelected ? 'selected' : undefined}
      onPointerDown={longPress.onPointerDown}
      onPointerMove={longPress.onPointerMove}
      onPointerUp={longPress.onPointerUp}
      onPointerCancel={longPress.onPointerCancel}
      onPointerLeave={longPress.onPointerLeave}
      onClickCapture={(e) => {
        if (longPress.consumeLongPress()) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={() => {
        if (selectionMode && selectable) {
          onToggleSelect?.(rowId);
        }
      }}
      className={cn(
        selectable && 'hold-distortion-target',
        canHold && 'select-none',
        selectionMode && selectable && 'cursor-pointer select-none',
        isSelected && 'bg-primary/[0.06]',
      )}
    >
      {children}
    </TableRow>
  );
}
