import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  BentoWorkspaceCanvas,
  BentoWorkspaceShell,
  BentoWorkspaceSidebar,
} from './bento-workspace-shell';
import { FloatingContextMenu, FloatingContextMenuItem } from './floating-context-menu';

describe('Master BentoWorkspaceShell and FloatingContextMenu', () => {
  it('renders left/right internal sidebars alongside adaptive center canvas inside the shell', () => {
    const { container, rerender } = render(
      <BentoWorkspaceShell>
        <BentoWorkspaceSidebar open side="left">
          <span>Left Tools</span>
        </BentoWorkspaceSidebar>
        <BentoWorkspaceCanvas>
          <span>Center Canvas</span>
        </BentoWorkspaceCanvas>
        <BentoWorkspaceSidebar open={false} side="right">
          <span>Right History</span>
        </BentoWorkspaceSidebar>
      </BentoWorkspaceShell>,
    );

    const leftSidebar = container.querySelector('[data-slot="bento-workspace-sidebar-left"]');
    const rightSidebar = container.querySelector('[data-slot="bento-workspace-sidebar-right"]');
    const canvas = container.querySelector('[data-slot="bento-workspace-canvas"]');

    expect(leftSidebar).toHaveAttribute('data-state', 'open');
    expect(rightSidebar).toHaveAttribute('data-state', 'closed');
    expect(canvas?.className).toContain('transition-');

    rerender(
      <BentoWorkspaceShell>
        <BentoWorkspaceSidebar open side="left">
          <span>Left Tools</span>
        </BentoWorkspaceSidebar>
        <BentoWorkspaceCanvas>
          <span>Center Canvas</span>
        </BentoWorkspaceCanvas>
        <BentoWorkspaceSidebar open side="right">
          <span>Right History</span>
        </BentoWorkspaceSidebar>
      </BentoWorkspaceShell>,
    );
    expect(rightSidebar).toHaveAttribute('data-state', 'open');
  });

  it('invokes menuitem actions, supports Escape dismissal, and outside pointer dismissal on FloatingContextMenu', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onDismiss = vi.fn();

    render(
      <div>
        <button type="button">Outside Area</button>
        <FloatingContextMenu
          open
          x={120}
          y={80}
          title="Menu Aksi"
          ariaLabel="Menu Konteks Uji"
          onDismiss={onDismiss}
        >
          <FloatingContextMenuItem label="Hapus Jalur" tone="destructive" onSelect={onSelect} />
        </FloatingContextMenu>
      </div>,
    );

    await user.click(screen.getByRole('menuitem', { name: 'Hapus Jalur' }));
    expect(onSelect).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside Area' }));
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });
});
