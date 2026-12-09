import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SupabaseQuotaKpiGrid } from './SupabaseQuotaKpiGrid';

const SAMPLE_STATS = {
  storedFileCount: 3,
  storedTotalBytes: 2_048,
  unarchivedCompletedCount: 1,
  unarchivedCompletedBytes: 1_024,
  unarchivedAbandonedCount: 1,
  unarchivedAbandonedBytes: 512,
  unarchivedInProgressCount: 1,
  unarchivedInProgressBytes: 512,
  archivedStillInStorageCount: 0,
  archivedStillInStorageBytes: 0,
  byProvider: {
    r2: {
      audioFileCount: 19,
      audioBytes: 6_850_000,
      selfieFileCount: 1,
      selfieBytes: 120_000,
      totalBytes: 6_970_000,
    },
    supabase: {
      audioFileCount: 2,
      audioBytes: 1_024,
      selfieFileCount: 0,
      selfieBytes: 0,
      totalBytes: 1_024,
    },
  },
};

const SAMPLE_DB_STATS = {
  databaseBytes: 13_000_000,
  quotaBytes: 500 * 1024 * 1024,
  publicSchemaBytes: 1_070_000,
  systemOverheadBytes: 11_930_000,
  tableSizes: [
    { tableName: 'answers', totalBytes: 208_000, rowEstimate: 42 },
    { tableName: 'interviews', totalBytes: 144_000, rowEstimate: 4 },
  ],
  purgeableBackedUpSessionsCount: 0,
  purgeableBackedUpAnswersCount: 0,
  purgeableBackedUpAudioPathsCount: 0,
  activeLiveSessionsCount: 1,
};

describe('SupabaseQuotaKpiGrid minimalist cards and detail modal', () => {
  it('hides empirical sub-metrics by default and opens minimalist modal on Lihat detail click', async () => {
    const user = userEvent.setup();

    render(
      <SupabaseQuotaKpiGrid
        stats={SAMPLE_STATS}
        dbStats={SAMPLE_DB_STATS}
        activeProvider="r2"
      />,
    );

    expect(screen.getByText('Kapasitas Cloudflare R2 Storage')).toBeInTheDocument();
    expect(screen.getByText('Kapasitas Supabase Storage')).toBeInTheDocument();
    expect(screen.getByText('Kapasitas Database PostgreSQL')).toBeInTheDocument();

    expect(screen.queryByText('Rekaman Audio')).not.toBeInTheDocument();
    expect(screen.queryByText('Data Aplikasi (public)')).not.toBeInTheDocument();
    expect(screen.queryByText('answers')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Lihat detail kapasitas Cloudflare R2 Storage' }),
    );
    expect(await screen.findByRole('heading', { name: 'Detail Cloudflare R2 Storage' })).toBeInTheDocument();
    expect(screen.getByText('Rekaman Audio')).toBeInTheDocument();
    expect(screen.getByText('Foto Selfie')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tutup' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Detail Cloudflare R2 Storage' }),
      ).not.toBeInTheDocument();
    });

    await user.click(
      screen.getByRole('button', { name: 'Lihat detail kapasitas Database PostgreSQL' }),
    );
    expect(await screen.findByRole('heading', { name: 'Detail Database PostgreSQL' })).toBeInTheDocument();
    expect(screen.getByText('Data Aplikasi (public)')).toBeInTheDocument();
    expect(screen.getByText('Sistem Database')).toBeInTheDocument();
    expect(screen.getByText('answers')).toBeInTheDocument();
  });
});
