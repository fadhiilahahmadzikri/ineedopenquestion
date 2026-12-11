import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ScrubField } from './scrub-field';

describe('ScrubField', () => {
  it('renders embedded label, suffix, keyboard steps, typed blur commits, and horizontal pointer scrubbing', () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();

    render(
      <ScrubField
        id="sf-radius"
        label="Batas rekam"
        suffix="dtk"
        defaultValue={90}
        min={10}
        max={600}
        step={5}
        sensitivity={2}
        fineMultiplier={1}
        onChange={onChange}
        onCommit={onCommit}
      />,
    );

    const input = screen.getByRole('spinbutton', { name: 'Batas rekam' });
    expect(input).toHaveValue('90');
    expect(input).toHaveAttribute('aria-valuenow', '90');
    expect(screen.getByText('dtk')).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(95);
    expect(onCommit).toHaveBeenLastCalledWith(95);

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '120' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(120);
    expect(onCommit).toHaveBeenLastCalledWith(120);

    const root = input.closest('[data-slot="scrub-field"]') as HTMLElement;
    fireEvent.pointerDown(root, { pointerId: 1, button: 0, clientX: 100 });
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 104 });
    fireEvent.pointerMove(root, { pointerId: 1, clientX: 114 });
    fireEvent.pointerUp(root, { pointerId: 1, clientX: 114 });

    expect(onChange).toHaveBeenLastCalledWith(145);
    expect(onCommit).toHaveBeenLastCalledWith(145);
  });

  it('prevents text-selection cursor while unfocused and keeps fill bar + cursor delta badge synced during drag', () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();

    render(
      <ScrubField
        id="sf-sync"
        label="Simpan data"
        suffix="hr"
        defaultValue={100}
        min={0}
        max={200}
        step={1}
        sensitivity={2}
        fineMultiplier={1}
        onChange={onChange}
        onCommit={onCommit}
      />,
    );

    const input = screen.getByRole('spinbutton', { name: 'Simpan data' }) as HTMLInputElement;
    const root = input.closest('[data-slot="scrub-field"]') as HTMLElement;
    const fillBar = root.querySelector('.origin-left') as HTMLElement;
    const ghostBadge = root.querySelector('.rounded-full') as HTMLElement;

    expect(root).toHaveAttribute('data-typing', 'false');
    expect(input.className).toContain('group-data-[typing=false]:pointer-events-none');
    expect(fillBar.style.transform).toBe('scaleX(0.5)');

    fireEvent.pointerDown(root, { pointerId: 2, button: 0, clientX: 50 });
    fireEvent.pointerMove(root, { pointerId: 2, clientX: 54 });
    fireEvent.pointerMove(root, { pointerId: 2, clientX: 154 });

    expect(input.value).toBe('150');
    expect(fillBar.style.transform).toBe('scaleX(0.75)');
    expect(ghostBadge.textContent).toBe('+50');
    expect(ghostBadge.style.transform).toMatch(/translate3d\(154px,\s*-100%,\s*0(?:px)?\)/);

    fireEvent.pointerUp(root, { pointerId: 2, clientX: 154 });
    expect(onChange).toHaveBeenLastCalledWith(150);
    expect(onCommit).toHaveBeenLastCalledWith(150);
  });
});
