import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  AdminArchiveSkeleton,
  AdminGenericSkeleton,
  AdminSessionDetailSkeleton,
  AdminShellSkeleton,
  AuthCardSkeleton,
  LandingSkeleton,
  RespondentDoneSkeleton,
  RespondentRunSkeleton,
} from '../index';

describe('Page Suspense skeleton suites', () => {
  it('renders landing, admin, auth, and respondent skeletons with shimmering placeholders', () => {
    const { container, rerender } = render(<LandingSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat halaman utama/i })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="skeleton"].skeleton-shimmer').length).toBeGreaterThan(5);

    rerender(<AdminShellSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat dashboard admin/i })).toBeInTheDocument();

    rerender(<AuthCardSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat halaman$/i })).toBeInTheDocument();

    rerender(<AdminGenericSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat halaman admin/i })).toBeInTheDocument();

    rerender(<AdminSessionDetailSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat detail jawaban sesi/i })).toBeInTheDocument();

    rerender(<AdminArchiveSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat penyimpanan dan arsip/i })).toBeInTheDocument();

    rerender(<RespondentRunSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat sesi pertanyaan/i })).toBeInTheDocument();

    rerender(<RespondentDoneSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat halaman selesai wawancara/i })).toBeInTheDocument();
  });
});
