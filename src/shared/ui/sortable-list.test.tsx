import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSortableList, useSortableRow } from '@/shared/lib/hooks';
import { SortableDragHandle, SortableListContainer } from './sortable-list';

interface TestRowItem {
  id: string;
  label: string;
}

const SAMPLE_ITEMS: TestRowItem[] = [
  { id: 'a', label: 'Item Pertama' },
  { id: 'b', label: 'Item Kedua' },
  { id: 'c', label: 'Item Ketiga' },
];

function SortableTestRow({ item, disabled }: { item: TestRowItem; disabled?: boolean }) {
  const { attributes, listeners, setNodeRef } = useSortableRow({ id: item.id, disabled });
  return (
    <div ref={setNodeRef}>
      <span>{item.label}</span>
      <SortableDragHandle
        attributes={attributes}
        listeners={listeners}
        disabled={disabled}
        ariaLabel={`Geser ${item.label}`}
      />
    </div>
  );
}

describe('useSortableList & SortableListContainer', () => {
  it('reorders items immutably with metadata on valid drag end and ignores invalid/disabled drops', () => {
    const onReorder = vi.fn();
    const { result, rerender } = renderHook(
      ({ disabled }: { disabled: boolean }) =>
        useSortableList({
          items: SAMPLE_ITEMS,
          getId: (item) => item.id,
          disabled,
          onReorder,
        }),
      { initialProps: { disabled: false } },
    );

    expect(result.current.itemIds).toEqual(['a', 'b', 'c']);

    act(() => {
      result.current.handleDragEnd({ active: { id: 'a' }, over: null } as never);
      result.current.handleDragEnd({ active: { id: 'a' }, over: { id: 'a' } } as never);
      result.current.handleDragEnd({ active: { id: 'a' }, over: { id: 'missing' } } as never);
    });
    expect(onReorder).not.toHaveBeenCalled();

    act(() => {
      result.current.handleDragEnd({ active: { id: 'a' }, over: { id: 'c' } } as never);
    });
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder).toHaveBeenCalledWith(
      [SAMPLE_ITEMS[1], SAMPLE_ITEMS[2], SAMPLE_ITEMS[0]],
      { activeId: 'a', overId: 'c', oldIndex: 0, newIndex: 2 },
    );
    expect(SAMPLE_ITEMS.map((item) => item.id)).toEqual(['a', 'b', 'c']);

    rerender({ disabled: true });
    act(() => {
      result.current.handleDragEnd({ active: { id: 'b' }, over: { id: 'a' } } as never);
    });
    expect(onReorder).toHaveBeenCalledTimes(1);
  });

  it('renders borderless SVG-only drag handles with 44px mobile targets and respects disabled state', () => {
    const { rerender } = render(
      <SortableListContainer items={SAMPLE_ITEMS} getId={(item) => item.id} onReorder={vi.fn()}>
        {SAMPLE_ITEMS.map((item) => (
          <SortableTestRow key={item.id} item={item} />
        ))}
      </SortableListContainer>,
    );

    const handle = screen.getByRole('button', { name: 'Geser Item Pertama' });
    expect(handle).toBeEnabled();
    expect(handle).toHaveClass('touch-none', 'max-md:size-11', 'cursor-grab');
    expect(handle.className).not.toContain('var(--btn-outline-bg)');
    expect(handle.querySelector('svg')).not.toBeNull();

    rerender(
      <SortableListContainer
        items={SAMPLE_ITEMS}
        getId={(item) => item.id}
        disabled
        onReorder={vi.fn()}
      >
        {SAMPLE_ITEMS.map((item) => (
          <SortableTestRow key={item.id} item={item} disabled />
        ))}
      </SortableListContainer>,
    );

    expect(screen.getByRole('button', { name: 'Geser Item Pertama' })).toBeDisabled();
  });
});
