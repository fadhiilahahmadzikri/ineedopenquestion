import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileJsonIcon } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu';

describe('DropdownMenu agnostic async pending lifecycle', () => {
  it('keeps menu open showing Memproses... + trailing spinner while Promise runs and closes cleanly when settled', async () => {
    const user = userEvent.setup();
    let resolveTask!: () => void;
    const asyncAction = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveTask = resolve;
        }),
    );

    render(
      <DropdownMenu>
        <DropdownMenuTrigger render={<button type="button">Buka Menu</button>} />
        <DropdownMenuContent>
          <DropdownMenuItem
            icon={<FileJsonIcon aria-hidden="true" />}
            onAsyncClick={asyncAction}
          >
            Salin Teks JSON
          </DropdownMenuItem>
          <DropdownMenuItem>Opsi Lain</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    await user.click(screen.getByRole('button', { name: 'Buka Menu' }));
    const copyItem = await screen.findByRole('menuitem', { name: 'Salin Teks JSON' });

    await user.click(copyItem);
    expect(asyncAction).toHaveBeenCalledTimes(1);

    const processingItem = await screen.findByRole('menuitem', { name: /Memproses.../i });
    expect(processingItem).toBeInTheDocument();
    expect(processingItem).toHaveAttribute('aria-busy', 'true');
    expect(
      processingItem.querySelector('[data-slot="dropdown-menu-item-spinner"]'),
    ).not.toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Opsi Lain' })).toBeInTheDocument();

    resolveTask();

    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: /Memproses.../i })).not.toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: 'Opsi Lain' })).not.toBeInTheDocument();
    });
  });
});
