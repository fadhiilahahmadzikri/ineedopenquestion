'use client';

import { useRef, type ReactNode } from 'react';
import { useLongPress } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { useOptionalHoldDistortionStage } from '@/shared/ui/hold-distortion';
import { TableRow } from '@/shared/ui/table';

interface SessionTableRowProps {
  sessionId: string;
  selectionMode: boolean;
  isSelected: boolean;
  longPressEnabled: boolean;
  onEnterSelectionMode?: (sessionId: string) => void;
  onToggleSelect?: (sessionId: string) => void;
  children: ReactNode;
}

export function SessionTableRow({
  sessionId,
  selectionMode,
  isSelected,
  longPressEnabled,
  onEnterSelectionMode,
  onToggleSelect,
  children,
}: SessionTableRowProps) {
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const stageBridge = useOptionalHoldDistortionStage();
  const longPress = useLongPress({
    disabled: selectionMode || !longPressEnabled,
    targetRef: rowRef,
    sourceId: sessionId,
    stageBridge,
    onLongPress: () => onEnterSelectionMode?.(sessionId),
  });

  return (
    <TableRow
      ref={rowRef}
      data-selected={isSelected || undefined}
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
        if (selectionMode) {
          onToggleSelect?.(sessionId);
        }
      }}
      className={cn(
        'hold-distortion-target',
        longPressEnabled && !selectionMode && 'select-none',
        selectionMode && 'cursor-pointer select-none',
        isSelected && 'bg-primary/[0.06]',
      )}
    >
      {children}
    </TableRow>
  );
}
