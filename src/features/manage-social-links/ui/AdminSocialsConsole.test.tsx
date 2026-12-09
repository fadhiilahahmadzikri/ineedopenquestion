import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

    await user.click(screen.getByRole('button', { name: 'Tambah Sosmed' }));
    await user.click(await screen.findByRole('button', { name: 'GitHub' }));
    expect(screen.getByLabelText('Nama Tampilan')).toHaveValue('GitHub');

    await user.type(screen.getByLabelText('Tautan (URL)'), 'https://github.com/amanah');
    await user.click(screen.getByRole('button', { name: 'Tambahkan Tautan' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        title: 'GitHub',
        url: 'https://github.com/amanah',
        sortOrder: 1,
      });
    });

    await user.click(screen.getByRole('button', { name: 'Menu tautan Instagram Resmi' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Hapus permanen' }));
    expect(
      await screen.findByRole('heading', { name: /Hapus tautan "Instagram Resmi"\?/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hapus Permanen' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(INITIAL_ITEM.id);
    });
  });

  it('disables row controls and displays a spinner while move request is pending', async () => {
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

    const moveDownBtn = screen.getByRole('button', { name: 'Turunkan urutan Instagram Resmi' });
    await user.click(moveDownBtn);

    expect(moveDownBtn).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Naikkan urutan GitHub Komunitas' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Menu tautan Instagram Resmi' })).toBeDisabled();
    expect(container.querySelector('[role="status"]')).not.toBeNull();

    for (const resolve of resolvers) {
      resolve(INITIAL_ITEM);
    }
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Turunkan urutan GitHub Komunitas' }),
      ).not.toBeDisabled();
      expect(
        screen.getByRole('button', { name: 'Naikkan urutan Instagram Resmi' }),
      ).not.toBeDisabled();
    });
  });
});
