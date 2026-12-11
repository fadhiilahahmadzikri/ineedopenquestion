import { useCallback, useMemo } from 'react';
import {
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export const SORTABLE_LIST_SENSORS_CONFIG = {
  POINTER_DISTANCE_PX: 6,
  TOUCH_DELAY_MS: 120,
  TOUCH_TOLERANCE_PX: 8,
} as const;

export interface ReorderEventMeta {
  activeId: string;
  overId: string;
  oldIndex: number;
  newIndex: number;
}

interface UseSortableListOptions<T> {
  items: readonly T[];
  getId: (item: T) => string;
  disabled?: boolean;
  onReorder: (nextItems: T[], meta: ReorderEventMeta) => void;
}

/**
 * Reusable framework-agnostic sortable list hook wrapping @dnd-kit sensor config,
 * closest-center collision detection, and immutable arrayMove reordering.
 */
export function useSortableList<T>({
  items,
  getId,
  disabled = false,
  onReorder,
}: UseSortableListOptions<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: SORTABLE_LIST_SENSORS_CONFIG.POINTER_DISTANCE_PX },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: SORTABLE_LIST_SENSORS_CONFIG.TOUCH_DELAY_MS,
        tolerance: SORTABLE_LIST_SENSORS_CONFIG.TOUCH_TOLERANCE_PX,
      },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const itemIds = useMemo(() => items.map(getId), [getId, items]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (disabled) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const activeId = String(active.id);
      const overId = String(over.id);
      const oldIndex = itemIds.indexOf(activeId);
      const newIndex = itemIds.indexOf(overId);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;

      const nextItems = arrayMove([...items], oldIndex, newIndex);
      onReorder(nextItems, { activeId, overId, oldIndex, newIndex });
    },
    [disabled, itemIds, items, onReorder],
  );

  return {
    sensors,
    itemIds,
    collisionDetection: closestCenter,
    handleDragEnd,
  };
}

interface UseSortableRowOptions {
  id: string;
  disabled?: boolean;
}

/**
 * Binds an individual item container and handle to SortableListContainer.
 */
export function useSortableRow({ id, disabled = false }: UseSortableRowOptions) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });

  return {
    attributes,
    listeners,
    setNodeRef,
    transformStyle: CSS.Transform.toString(transform),
    transition,
    isDragging,
  };
}
