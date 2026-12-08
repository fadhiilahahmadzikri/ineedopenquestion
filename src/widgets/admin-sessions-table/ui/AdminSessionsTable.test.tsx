import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminSessionsTable } from './AdminSessionsTable';

describe('AdminSessionsTable', () => {
  it('renders compact session rows with status indicator and icon-only detail link', () => {
    render(
      <TooltipProvider>
        <AdminSessionsTable
          sessions={[
            {
              id: '11111111-1111-4111-8111-111111111111',
              interviewTitle: 'Survei Klinik',
              status: 'completed',
              respondentName: 'Budi Santoso',
              firstAnswerPreview: 'Pelayanannya ramah dan cepat',
              activeAnswerCount: 4,
              startedAt: '2026-12-07T09:00:00.000Z',
            },
          ]}
          totalCount={1}
          page={1}
          pageSize={20}
          totalPages={1}
          basePath="/admin/sessions"
        />
      </TooltipProvider>,
    );

    expect(screen.getByRole('link', { name: 'Budi Santoso' })).toHaveAttribute(
      'href',
      '/admin/sessions/11111111-1111-4111-8111-111111111111',
    );
    expect(screen.getByText('Selesai')).toBeInTheDocument();
    expect(screen.getByText('Survei Klinik')).toBeInTheDocument();
    expect(screen.getByText('4 pertanyaan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lihat detail jawaban' })).toHaveAttribute(
      'href',
      '/admin/sessions/11111111-1111-4111-8111-111111111111',
    );
    expect(screen.getByText('Menampilkan 1-1 dari 1 sesi')).toBeInTheDocument();
  });

  it('distinguishes unfinished offline sessions as Belum selesai', () => {
    render(
      <TooltipProvider>
        <AdminSessionsTable
          sessions={[
            {
              id: '22222222-2222-4222-8222-222222222222',
              presenceKey: 'offline-key-1',
              interviewTitle: 'Survei Klinik',
              status: 'in_progress',
              respondentName: null,
              firstAnswerPreview: null,
              activeAnswerCount: 0,
              startedAt: '2026-12-07T09:00:00.000Z',
            },
          ]}
          totalCount={1}
          page={1}
          pageSize={20}
          totalPages={1}
          basePath="/admin/sessions"
        />
      </TooltipProvider>,
    );

    expect(screen.getByText('Belum selesai')).toBeInTheDocument();
    expect(screen.getByText('Sesi belum berjawab')).toBeInTheDocument();
  });
});
