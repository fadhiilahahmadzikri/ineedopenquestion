import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QuotaCapacityBoard } from './QuotaCapacityBoard';

vi.mock('@/features/manage-storage-objects', () => ({
  StorageDriverObjectsDialog: ({ provider }: { provider: string | null }) =>
    provider ? <div data-testid="mock-storage-dialog">storage:{provider}</div> : null,
}));

vi.mock('@/features/manage-database', () => ({
  DatabaseInspectorDialog: ({ open }: { open: boolean }) =>
    open ? <div data-testid="mock-db-dialog">db-open</div> : null,
}));

const STATS = {
  storedFileCount: 1,
  storedTotalBytes: 1024,
  unarchivedCompletedCount: 0,
  unarchivedCompletedBytes: 0,
  unarchivedAbandonedCount: 0,
  unarchivedAbandonedBytes: 0,
  unarchivedInProgressCount: 1,
  unarchivedInProgressBytes: 1024,
  archivedStillInStorageCount: 0,
  archivedStillInStorageBytes: 0,
  byProvider: {
    r2: { audioFileCount: 1, audioBytes: 1024, selfieFileCount: 0, selfieBytes: 0, totalBytes: 1024 },
    supabase: { audioFileCount: 0, audioBytes: 0, selfieFileCount: 0, selfieBytes: 0, totalBytes: 0 },
  },
};

const DB_STATS = {
  databaseBytes: 10_000_000,
  quotaBytes: 500 * 1024 * 1024,
  publicSchemaBytes: 500_000,
  systemOverheadBytes: 9_500_000,
  tableSizes: [{ tableName: 'answers', totalBytes: 200_000, rowEstimate: 5 }],
  purgeableBackedUpSessionsCount: 0,
  purgeableBackedUpAnswersCount: 0,
  purgeableBackedUpAudioPathsCount: 0,
  activeLiveSessionsCount: 1,
};

describe('QuotaCapacityBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens StorageDriverObjectsDialog and DatabaseInspectorDialog when clicking Lihat detail', async () => {
    const user = userEvent.setup();
    render(<QuotaCapacityBoard stats={STATS} dbStats={DB_STATS} activeProvider="r2" />);

    await user.click(
      screen.getByRole('button', { name: 'Lihat detail kapasitas Cloudflare R2 Storage' }),
    );
    expect(screen.getByTestId('mock-storage-dialog')).toHaveTextContent('storage:r2');

    await user.click(
      screen.getByRole('button', { name: 'Lihat detail kapasitas Database PostgreSQL' }),
    );
    expect(screen.getByTestId('mock-db-dialog')).toHaveTextContent('db-open');
  });
});
