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
});
