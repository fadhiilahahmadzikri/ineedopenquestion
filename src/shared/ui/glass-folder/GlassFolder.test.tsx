import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GlassFolder } from './index';

describe('GlassFolder agnostic component', () => {
  it('renders localized label/meta, toggles open state with Escape close, and manages inert on inner sheets', async () => {
    const user = userEvent.setup();
    const onFileSelect = vi.fn();

    const { container } = render(
      <GlassFolder
        label="Arsip Wawancara"
        meta="2 wawancara"
        tone="auto"
        art="none"
        files={[
          { name: 'Wawancara Produk A', meta: '12 sesi' },
          { name: 'Survei Klinik B', meta: '4 sesi', href: '/admin/interviews/iv-2' },
        ]}
        onFileSelect={onFileSelect}
        labels={{
          openVerb: 'Buka folder',
          closeVerb: 'Tutup folder',
          contentsSuffix: 'isi folder',
        }}
      />,
    );

    const root = container.querySelector('[data-slot="glass-folder"]') as HTMLElement;
    expect(root).toHaveAttribute('data-tone', 'auto');
    expect(root).not.toHaveAttribute('data-open');

    const filesList = screen.getByRole('list', { name: 'Arsip Wawancara isi folder' });
    expect(filesList).toHaveAttribute('inert');

    const toggleButton = screen.getByRole('button', { name: 'Buka folder Arsip Wawancara, 2 wawancara' });
    await user.click(toggleButton);

    expect(root).toHaveAttribute('data-open', 'true');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(filesList).not.toHaveAttribute('inert');

    const firstSheetBtn = screen.getByRole('button', { name: /Wawancara Produk A/i });
    await user.click(firstSheetBtn);
    expect(onFileSelect).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Wawancara Produk A', meta: '12 sesi' }),
      0,
    );

    const secondSheetLink = screen.getByRole('link', { name: /Survei Klinik B/i });
    expect(secondSheetLink).toHaveAttribute('href', '/admin/interviews/iv-2');

    await user.keyboard('{Escape}');
    expect(root).not.toHaveAttribute('data-open');
    expect(filesList).toHaveAttribute('inert');
    expect(toggleButton).toHaveFocus();
  });

  it('supports corner link action directly to destination URL', () => {
    render(
      <GlassFolder
        label="Arsip Wawancara"
        meta="5 wawancara"
        action="link"
        actionHref="/admin?status=archived"
        actionLabel="Buka semua arsip wawancara"
        files={[]}
      />,
    );

    const actionLink = screen.getByRole('link', { name: 'Buka semua arsip wawancara' });
    expect(actionLink).toHaveAttribute('href', '/admin?status=archived');
  });

  it('opens frosted context menu for action="more" and triggers add/onFilesChange for action="add"', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    const onFilesChange = vi.fn();

    const { rerender } = render(
      <GlassFolder
        label="Folders"
        action="more"
        tone="dark"
        menu={[{ label: 'Lihat semua', onSelect: onRename }]}
      />,
    );

    const moreBtn = screen.getByRole('button', { name: /More options for Folders/i });
    await user.click(moreBtn);
    await user.click(screen.getByRole('menuitem', { name: 'Lihat semua' }));
    expect(onRename).toHaveBeenCalledTimes(1);

    rerender(
      <GlassFolder
        label="Catatan"
        action="add"
        tone="light"
        files={[]}
        onAdd={() => ({ name: 'Item Baru', meta: 'Baru saja' })}
        onFilesChange={onFilesChange}
      />,
    );

    const addBtn = screen.getByRole('button', { name: /Add item to Catatan/i });
    await user.click(addBtn);
    expect(onFilesChange).toHaveBeenCalledWith([{ name: 'Item Baru', meta: 'Baru saja' }]);
    expect(screen.getByText('Item Baru')).toBeInTheDocument();
  });
});
