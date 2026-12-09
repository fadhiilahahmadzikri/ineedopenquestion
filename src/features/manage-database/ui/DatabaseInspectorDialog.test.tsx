import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseInspectorDialog } from './DatabaseInspectorDialog';

const { fetchTablesSpy, fetchRowsSpy, updateRowSpy, bulkDeleteSpy } = vi.hoisted(() => ({
  fetchTablesSpy: vi.fn(),
  fetchRowsSpy: vi.fn(),
  updateRowSpy: vi.fn(),
  bulkDeleteSpy: vi.fn(),
}));

vi.mock('../api/database-admin.client', () => ({
  fetchDatabaseTablesClient: (...args: unknown[]) => fetchTablesSpy(...args),
  fetchDatabaseTableRowsClient: (...args: unknown[]) => fetchRowsSpy(...args),
  insertDatabaseRowClient: vi.fn(),
  updateDatabaseRowClient: (...args: unknown[]) => updateRowSpy(...args),
  bulkDeleteDatabaseRowsClient: (...args: unknown[]) => bulkDeleteSpy(...args),
}));

const SAMPLE_DB_STATS = {
  databaseBytes: 13_000_000,
  quotaBytes: 500 * 1024 * 1024,
  publicSchemaBytes: 1_070_000,
  systemOverheadBytes: 11_930_000,
  tableSizes: [{ tableName: 'interviews', totalBytes: 212_992, rowEstimate: 1 }],
  purgeableBackedUpSessionsCount: 0,
  purgeableBackedUpAnswersCount: 0,
  purgeableBackedUpAudioPathsCount: 0,
  activeLiveSessionsCount: 1,
};

const INTERVIEWS_TABLE = {
  name: 'interviews',
  totalBytes: 212_992,
  rowEstimate: 1,
  readOnly: false,
  supportsStorageCleanup: true,
  primaryKeys: ['id'],
  cascadeChildren: ['interview_sessions'],
  columns: [
    {
      name: 'id',
      dataType: 'uuid',
      udtName: 'uuid',
      isNullable: false,
      hasDefault: true,
      defaultExpr: 'gen_random_uuid()',
      isIdentity: false,
      isGenerated: false,
      isPrimaryKey: true,
      enumValues: null,
    },
    {
      name: 'title',
      dataType: 'text',
      udtName: 'text',
      isNullable: false,
      hasDefault: false,
      defaultExpr: null,
      isIdentity: false,
      isGenerated: false,
      isPrimaryKey: false,
      enumValues: null,
    },
    {
      name: 'status',
      dataType: 'USER-DEFINED',
      udtName: 'interview_status',
      isNullable: false,
      hasDefault: true,
      defaultExpr: "'draft'::interview_status",
      isIdentity: false,
      isGenerated: false,
      isPrimaryKey: false,
      enumValues: ['draft', 'published', 'archived'],
    },
  ],
};

describe('DatabaseInspectorDialog CRUD and cascade confirmation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchTablesSpy.mockResolvedValue({
      tables: [
        {
          name: 'interviews',
          totalBytes: 212_992,
          rowEstimate: 1,
          readOnly: false,
          supportsStorageCleanup: true,
        },
      ],
    });
    fetchRowsSpy.mockResolvedValue({
      table: INTERVIEWS_TABLE,
      rows: [
        {
          id: 'iv-1',
          title: 'Wawancara Klinik',
          status: 'published',
        },
      ],
      totalCount: 1,
      page: 1,
      pageSize: 25,
      totalPages: 1,
    });
    updateRowSpy.mockResolvedValue({
      row: { id: 'iv-1', title: 'Judul Baru', status: 'published' },
    });
    bulkDeleteSpy.mockResolvedValue({
      table: 'interviews',
      deletedCount: 1,
      deletedStorageFiles: 2,
    });
  });

  it('edits row via dynamic form and shows cascade plus storage cleanup option on bulk delete', async () => {
    const user = userEvent.setup();
    const onMutated = vi.fn();

    render(
      <DatabaseInspectorDialog
        open
        dbStats={SAMPLE_DB_STATS}
        onOpenChange={vi.fn()}
        onMutated={onMutated}
      />,
    );

    expect(await screen.findByText('Wawancara Klinik')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit baris ["iv-1"]' }));
    expect(await screen.findByRole('heading', { name: 'Edit Baris: interviews' })).toBeInTheDocument();

    const titleInput = screen.getByLabelText(/title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Judul Baru');
    await user.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));

    await waitFor(() => {
      expect(updateRowSpy).toHaveBeenCalledWith({
        table: 'interviews',
        primaryKey: { id: 'iv-1' },
        values: { title: 'Judul Baru', status: 'published' },
      });
    });

    await user.click(screen.getByRole('checkbox', { name: 'Pilih baris ["iv-1"]' }));
    await user.click(screen.getByRole('button', { name: /Hapus Terpilih \(1\)/i }));

    expect(
      await screen.findByRole('heading', { name: /Hapus permanen 1 baris dari "interviews"\?/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/interview_sessions/i)).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: /Ikut hapus file audio dan selfie terkait/i }),
    ).toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Hapus Permanen' }));

    await waitFor(() => {
      expect(bulkDeleteSpy).toHaveBeenCalledWith({
        table: 'interviews',
        primaryKeys: [{ id: 'iv-1' }],
        deleteRelatedStorage: true,
      });
      expect(onMutated).toHaveBeenCalled();
    });
  });
});
