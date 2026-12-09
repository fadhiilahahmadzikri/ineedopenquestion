import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageDriverObjectsDialog } from './StorageDriverObjectsDialog';

const { fetchObjectsSpy, purgeObjectsSpy } = vi.hoisted(() => ({
  fetchObjectsSpy: vi.fn(),
  purgeObjectsSpy: vi.fn(),
}));

vi.mock('../api/storage-objects.client', () => ({
  fetchStorageDriverObjectsClient: (...args: unknown[]) => fetchObjectsSpy(...args),
  purgeStorageDriverObjectsClient: (...args: unknown[]) => purgeObjectsSpy(...args),
  uploadStorageDriverObjectClient: vi.fn(),
  renameStorageDriverObjectClient: vi.fn(),
}));

const SAMPLE_LIST = {
  provider: 'r2' as const,
  bucketErrors: { audio: null, image: null },
  items: [
    {
      provider: 'r2' as const,
      kind: 'audio' as const,
      key: 'iv-1/sess-1/ans-1.webm',
      sizeBytes: 4096,
      lastModifiedAt: '2026-12-09T06:00:00.000Z',
      previewUrl: '/api/admin/storage/objects/content?provider=r2&kind=audio&key=iv-1%2Fsess-1%2Fans-1.webm',
      downloadUrl: '/api/admin/storage/objects/content?provider=r2&kind=audio&key=iv-1%2Fsess-1%2Fans-1.webm&download=1',
      dbRef: {
        entity: 'answer' as const,
        id: 'ans-1',
        sessionId: 'sess-1',
        sessionStatus: 'completed' as const,
        interviewId: 'iv-1',
        interviewTitle: 'Survei Klinik',
        archivedAt: null,
      },
    },
    {
      provider: 'r2' as const,
      kind: 'image' as const,
      key: 'admin-manual/orphan-selfie.webp',
      sizeBytes: 2048,
      lastModifiedAt: '2026-12-09T06:10:00.000Z',
      previewUrl: '/api/admin/storage/objects/content?provider=r2&kind=image&key=admin-manual%2Forphan-selfie.webp',
      downloadUrl: '/api/admin/storage/objects/content?provider=r2&kind=image&key=admin-manual%2Forphan-selfie.webp&download=1',
      dbRef: null,
    },
  ],
};

describe('StorageDriverObjectsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchObjectsSpy.mockResolvedValue(SAMPLE_LIST);
    purgeObjectsSpy.mockResolvedValue({
      provider: 'r2',
      deletedCount: 1,
      unlinkedAnswersCount: 1,
      unlinkedSessionsCount: 0,
    });
  });

  it('filters media kinds and requires explicit ConfirmActionDialog before bulk permanent purge', async () => {
    const user = userEvent.setup();
    const onMutated = vi.fn();

    render(
      <StorageDriverObjectsDialog
        provider="r2"
        activeProvider="r2"
        usedBytes={6144}
        onOpenChange={vi.fn()}
        onMutated={onMutated}
      />,
    );

    expect(await screen.findByText('iv-1/sess-1/ans-1.webm')).toBeInTheDocument();
    expect(screen.getByText('admin-manual/orphan-selfie.webp')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'File' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Status DB/i })).not.toBeInTheDocument();
    expect(screen.getByText('Jawaban')).toBeInTheDocument();
    expect(screen.getByText('Survei Klinik')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Gambar (1)' }));
    expect(screen.queryByText('iv-1/sess-1/ans-1.webm')).not.toBeInTheDocument();
    expect(screen.getByText('admin-manual/orphan-selfie.webp')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Semua (2)' }));
    await user.click(screen.getByRole('checkbox', { name: 'Pilih iv-1/sess-1/ans-1.webm' }));

    await user.click(screen.getByRole('button', { name: /Hapus Permanen \(1\)/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Hapus permanen 1 file dari Cloudflare R2 Storage\?/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 file di antaranya masih terhubung ke record database/i),
    ).toBeInTheDocument();
    expect(purgeObjectsSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Hapus Permanen' }));

    await waitFor(() => {
      expect(purgeObjectsSpy).toHaveBeenCalledWith({
        provider: 'r2',
        items: [{ kind: 'audio', key: 'iv-1/sess-1/ans-1.webm' }],
      });
      expect(onMutated).toHaveBeenCalledTimes(1);
    });
  });

  it('renders Rekaman Audio and Foto Selfie category cards with hover purge buttons in driver dialog', async () => {
    const user = userEvent.setup();
    const onPurgeCategory = vi.fn();

    render(
      <StorageDriverObjectsDialog
        provider="r2"
        activeProvider="r2"
        usedBytes={6144}
        providerStats={{
          audioFileCount: 1,
          audioBytes: 4096,
          selfieFileCount: 1,
          selfieBytes: 35520,
          totalBytes: 39616,
        }}
        onPurgeCategory={onPurgeCategory}
        onOpenChange={vi.fn()}
      />,
    );

    expect(await screen.findByText('Rekaman Audio')).toBeInTheDocument();
    expect(screen.getByText('Foto Selfie')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Purge Foto Selfie Cloudflare R2 Storage' }));
    expect(onPurgeCategory).toHaveBeenCalledWith({
      provider: 'r2',
      mediaCategory: 'selfie',
      fileCount: 1,
      bytes: 35520,
    });
  });
});
