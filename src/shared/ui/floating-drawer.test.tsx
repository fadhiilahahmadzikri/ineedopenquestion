import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FloatingDrawer } from './floating-drawer';

describe('FloatingDrawer', () => {
  it('renders Clerk tray-and-card shell with direction, anchor, and handle bar when open', () => {
    render(
      <FloatingDrawer
        open
        direction="top"
        anchor="top-right"
        contained
        title="Spektrum Audio"
        onClose={vi.fn()}
      >
        <div>Konten spektrum</div>
      </FloatingDrawer>,
    );

    const drawer = screen.getByRole('region', { name: 'Spektrum Audio' });
    expect(drawer).toHaveAttribute('data-direction', 'top');
    expect(drawer).toHaveAttribute('data-anchor', 'top-right');
    expect(drawer).toHaveClass('absolute', 'top-3', 'right-3', 'bg-surface-tray');
    expect(document.querySelector('[data-slot="floating-drawer-handle"]')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="floating-drawer-card"]')).toHaveClass('bg-card');
    expect(screen.getByText('Konten spektrum')).toBeInTheDocument();
  });

  it('does not render when closed and dismisses on Escape or close button', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <FloatingDrawer open={false} onClose={onClose} title="Tersembunyi">
        <p>Tersembunyi</p>
      </FloatingDrawer>,
    );

    expect(screen.queryByRole('region', { name: 'Tersembunyi' })).not.toBeInTheDocument();

    rerender(
      <FloatingDrawer open direction="right" anchor="bottom-right" onClose={onClose} title="Warna Node">
        <input aria-label="Pilih warna" type="color" defaultValue="#38bdf8" />
      </FloatingDrawer>,
    );

    expect(screen.getByRole('region', { name: 'Warna Node' })).toHaveAttribute(
      'data-direction',
      'right',
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.keyUp(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Tutup panel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('docks flush to top/bottom bezel with edgeStyle="flush"', () => {
    const { rerender } = render(
      <FloatingDrawer
        open
        direction="top"
        anchor="top-center"
        edgeStyle="flush"
        contained
        title="Pintasan Flush"
        onClose={vi.fn()}
      >
        <div>Isi flush</div>
      </FloatingDrawer>,
    );

    const topDrawer = screen.getByRole('region', { name: 'Pintasan Flush' });
    expect(topDrawer).toHaveAttribute('data-edge', 'flush');
    expect(topDrawer).toHaveClass('top-0', 'rounded-t-none', 'border-t-0');

    rerender(
      <FloatingDrawer
        open
        direction="bottom"
        anchor="bottom-right"
        edgeStyle="flush"
        contained
        title="Warna Flush"
        onClose={vi.fn()}
      >
        <div>Isi bawah</div>
      </FloatingDrawer>,
    );

    const bottomDrawer = screen.getByRole('region', { name: 'Warna Flush' });
    expect(bottomDrawer).toHaveClass('bottom-0', 'rounded-b-none', 'border-b-0');
  });

  it('closes on outside pointerdown when dismissOnOutsideClick is true while ignoring drawer internals and ignored trigger selector', () => {
    const onClose = vi.fn();
    render(
      <div>
        <button type="button" data-slot="test-drawer-trigger">
          <span>Pemicu</span>
        </button>
        <div data-testid="outside-area">Luar panel</div>
        <FloatingDrawer
          open
          direction="bottom"
          anchor="bottom-center"
          edgeStyle="flush"
          dismissOnOutsideClick
          ignoreOutsideSelector='[data-slot="test-drawer-trigger"]'
          onClose={onClose}
          title="Panel Luar"
        >
          <button type="button">Aksi di dalam</button>
        </FloatingDrawer>
      </div>,
    );

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Aksi di dalam' }));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(screen.getByText('Pemicu'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(screen.getByTestId('outside-area'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
