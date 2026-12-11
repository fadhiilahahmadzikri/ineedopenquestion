import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SocialLinkRecord } from '@/entities/social-link';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminSocialsConsole } from './AdminSocialsConsole';

const { createSpy, updateSpy, deleteSpy, listSpy } = vi.hoisted(() => ({
  createSpy: vi.fn(),
  updateSpy: vi.fn(),
  deleteSpy: vi.fn(),
  listSpy: vi.fn(),
}));

vi.mock('../api/social-links.client', () => ({
  fetchSocialLinksClient: (...args: unknown[]) => listSpy(...args),
  createSocialLinkClient: (...args: unknown[]) => createSpy(...args),
  updateSocialLinkClient: (...args: unknown[]) => updateSpy(...args),
  deleteSocialLinkClient: (...args: unknown[]) => deleteSpy(...args),
}));

const INITIAL_ITEM: SocialLinkRecord = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Instagram Resmi',
  subtitle: '@klinikamanah',
  url: 'https://instagram.com/klinikamanah',
  platformKey: 'instagram',
  sortOrder: 0,
  isEnabled: true,
  createdAt: '2026-12-09T00:00:00.000Z',
  updatedAt: '2026-12-09T00:00:00.000Z',
};

describe('AdminSocialsConsole CRUD and template flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listSpy.mockResolvedValue([INITIAL_ITEM]);
    createSpy.mockResolvedValue({
      ...INITIAL_ITEM,
      id: '00000000-0000-4000-8000-000000000002',
      title: 'GitHub',
      url: 'https://github.com/amanah',
      platformKey: 'github',
      sortOrder: 1,
    });
    updateSpy.mockResolvedValue({ ...INITIAL_ITEM, isEnabled: false });
    deleteSpy.mockResolvedValue({ id: INITIAL_ITEM.id });
  });

    afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });
  });

  it('creates via quick template + URL auto-detection, toggles switch, and requires confirm before delete', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TooltipProvider>
        <AdminSocialsConsole initialItems={[INITIAL_ITEM]} />
      </TooltipProvider>,
    );

    expect(screen.getByText('Instagram Resmi')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="grouped-section"]')).not.toBeNull();
    expect(container.querySelector('.font-mono')).toBeNull();
    expect(screen.queryByRole('button', { name: /Naikkan urutan|Turunkan urutan/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Geser urutan Instagram Resmi' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Tambah Sosmed' }));
    await user.click(await screen.findByRole('button', { name: 'GitHub' }));
    expect(screen.getByLabelText('Nama Tampilan')).toHaveValue('GitHub');

    await user.type(screen.getByLabelText('Tautan (URL)'), 'https://github.com/amanah');
    await user.click(screen.getByRole('button', { name: 'Tambahkan Tautan' }));

    expect(createSpy).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('heading', { name: /Tambahkan tautan "GitHub"\?/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ya, Tambahkan' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        title: 'GitHub',
        url: 'https://github.com/amanah',
        sortOrder: 1,
      });
    });

    const toggleSwitch = screen.getByRole('switch', { name: 'Aktifkan atau matikan Instagram Resmi' });
    await user.click(toggleSwitch);
    expect(updateSpy).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('heading', { name: /Sembunyikan tautan "Instagram Resmi"\?/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ya, Sembunyikan' }));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(INITIAL_ITEM.id, { isEnabled: false });
    });

    const moreTrigger = screen.getByRole('button', { name: 'Menu tautan Instagram Resmi' });
    expect(moreTrigger.className).toContain('hover:bg-muted');
    expect(moreTrigger.className).not.toContain('var(--btn-outline-bg)');
    await user.click(moreTrigger);
    await user.click(await screen.findByRole('menuitem', { name: 'Hapus permanen' }));
    expect(
      await screen.findByRole('heading', { name: /Hapus tautan "Instagram Resmi"\?/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hapus Permanen' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(INITIAL_ITEM.id);
    });
  });

  it('prompts ConfirmActionDialog after drag reorder and only persists with spinner once confirmed', async () => {
    const user = userEvent.setup();
    const resolvers: Array<(val: SocialLinkRecord) => void> = [];
    updateSpy.mockImplementation(
      () =>
        new Promise<SocialLinkRecord>((resolve) => {
          resolvers.push(resolve);
        }),
    );

    const secondItem: SocialLinkRecord = {
      ...INITIAL_ITEM,
      id: '00000000-0000-4000-8000-000000000002',
      title: 'GitHub Komunitas',
      url: 'https://github.com/amanah',
      platformKey: 'github',
      sortOrder: 1,
    };
    listSpy.mockResolvedValue([secondItem, INITIAL_ITEM]);

    const { container } = render(
      <TooltipProvider>
        <AdminSocialsConsole initialItems={[INITIAL_ITEM, secondItem]} />
      </TooltipProvider>,
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const text = this.textContent ?? '';
      const isSecond = text.includes('GitHub Komunitas') && !text.includes('Instagram Resmi');
      const top = isSecond ? 64 : 0;
      return {
        x: 0,
        y: top,
        width: 400,
        height: 64,
        top,
        right: 400,
        bottom: top + 64,
        left: 0,
        toJSON: () => ({}),
      } as DOMRect;
    });

    const dragHandle = screen.getByRole('button', { name: 'Geser urutan Instagram Resmi' });
    dragHandle.focus();
    await user.keyboard(' {ArrowDown} ');

    // Must ask confirmation first before calling API or activating row spinner
    expect(
      await screen.findByRole('heading', { name: 'Simpan perubahan urutan tautan?' }),
    ).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    // Cancel must abort without saving
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Simpan perubahan urutan tautan?' }),
      ).not.toBeInTheDocument();
    });
    expect(updateSpy).not.toHaveBeenCalled();

    // Drag again and approve
    dragHandle.focus();
    await user.keyboard(' {ArrowDown} ');
    expect(
      await screen.findByRole('heading', { name: 'Simpan perubahan urutan tautan?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Simpan Urutan' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(secondItem.id, { sortOrder: 0 });
      expect(updateSpy).toHaveBeenCalledWith(INITIAL_ITEM.id, { sortOrder: 1 });
    });

    expect(
      container.querySelector('button[aria-label="Geser urutan Instagram Resmi"]'),
    ).toBeDisabled();
    expect(
      container.querySelector('button[aria-label="Geser urutan GitHub Komunitas"]'),
    ).toBeDisabled();
    expect(
      container.querySelector('button[aria-label="Menu tautan Instagram Resmi"]'),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: /Menyimpan urutan/i })).toBeDisabled();
    expect(container.querySelector('[role="status"]')).not.toBeNull();

    for (const resolve of resolvers) {
      resolve(INITIAL_ITEM);
    }
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Geser urutan GitHub Komunitas' })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: 'Geser urutan Instagram Resmi' })).not.toBeDisabled();
    });
  });

  it('uses borderless SVG-only drag handle and MoreVert menu and moves Add button into mobile SnackBar at 390px', async () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 390,
    });

    const user = userEvent.setup();
    const secondItem: SocialLinkRecord = {
      ...INITIAL_ITEM,
      id: '00000000-0000-4000-8000-000000000002',
      title: 'GitHub Komunitas',
      url: 'https://github.com/amanah',
      platformKey: 'github',
      sortOrder: 1,
    };

    render(
      <TooltipProvider>
        <AdminSocialsConsole initialItems={[INITIAL_ITEM, secondItem]} />
      </TooltipProvider>,
    );

    const snackBar = screen.getByRole('toolbar', { name: 'Tindakan tautan sosial media' });
    expect(within(snackBar).getByRole('button', { name: 'Tambah Sosmed' })).toBeInTheDocument();

    const dragHandle = screen.getByRole('button', { name: 'Geser urutan Instagram Resmi' });
    expect(dragHandle).toHaveClass('touch-none', 'max-md:size-11');

    const moreTrigger = screen.getByRole('button', { name: 'Menu tautan Instagram Resmi' });
    expect(moreTrigger).toHaveClass('max-md:size-11');
    expect(moreTrigger.className).not.toContain('var(--btn-outline-bg)');

    await user.click(moreTrigger);
    expect(await screen.findByRole('menuitem', { name: 'Ubah tautan' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Buka tautan' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Hapus permanen' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Naikkan urutan|Turunkan urutan/i })).not.toBeInTheDocument();
  });
});
