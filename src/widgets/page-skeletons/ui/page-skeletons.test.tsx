import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  AdminArchiveSkeleton,
  AdminGenericSkeleton,
  AdminSessionDetailSkeleton,
  LandingSkeleton,
  RespondentDoneSkeleton,
  RespondentRunSkeleton,
} from '../index';

describe('Page Suspense skeleton suites', () => {
  it('renders landing, admin, and respondent skeletons with shimmering placeholders', () => {
    const { container, rerender } = render(<LandingSkeleton />);
    expect(screen.getByRole('status', { name: /Memuat halaman utama/i })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="skeleton"].skeleton-shimmer').length).toBeGreaterThan(5);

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
