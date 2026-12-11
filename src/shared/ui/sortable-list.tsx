'use client';

import type { ReactNode } from 'react';
import { DndContext } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { GripVerticalIcon } from 'lucide-react';
import {
  useSortableList,
  useSortableRow,
  type ReorderEventMeta,
} from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';

interface SortableListContainerProps<T> {
  items: readonly T[];
  getId: (item: T) => string;
  disabled?: boolean;
  onReorder: (nextItems: T[], meta: ReorderEventMeta) => void;
  children: ReactNode;
}

/**
 * Shared vertical drag-and-drop list container encapsulating @dnd-kit context and strategy
 * so domain modules compose drag reordering without duplicating sensor wiring.
 */
export function SortableListContainer<T>({
  items,
  getId,
  disabled = false,
  onReorder,
  children,
}: SortableListContainerProps<T>) {
  const { sensors, itemIds, collisionDetection, handleDragEnd } = useSortableList({
    items,
    getId,
    disabled,
    onReorder,
  });

  return (
    <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragEnd={handleDragEnd}>
      <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

type SortableRowBinding = ReturnType<typeof useSortableRow>;

interface SortableDragHandleProps {
  attributes: SortableRowBinding['attributes'];
  listeners: SortableRowBinding['listeners'];
  disabled?: boolean;
  ariaLabel: string;
  title?: string;
  className?: string;
}

/**
 * Borderless SVG-only drag grip button matching Ghost row actions and 44px mobile touch targets.
 */
export function SortableDragHandle({
  attributes,
  listeners,
  disabled = false,
  ariaLabel,
  title,
  className,
}: SortableDragHandleProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      title={title}
      className={cn(
        'inline-flex size-9 touch-none select-none items-center justify-center rounded-md text-muted-foreground transition-colors outline-none max-md:size-11',
        'hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        disabled ? 'cursor-not-allowed opacity-35' : 'cursor-grab active:cursor-grabbing',
        className,
      )}
      {...attributes}
      {...listeners}
    >
      <GripVerticalIcon className="size-4" aria-hidden="true" />
    </button>
  );
}
