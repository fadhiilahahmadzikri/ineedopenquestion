import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { AdminSessionsTable } from './AdminSessionsTable';

describe('AdminSessionsTable', () => {
  it('renders compact session rows with lg ghost shelter, split date/time columns, sticky action, and hides pagination when <= pageSize', () => {
    const { container } = render(
      <TooltipProvider>
        <AdminSessionsTable
          sessions={[
            {
              id: '11111111-1111-4111-8111-111111111111',
              interviewTitle: 'Survei Klinik',
              status: 'completed',
              respondentName: 'Budi Santoso',
              respondentAge: 29,
              firstAnswerPreview: 'Pelayanannya ramah dan cepat',
              activeAnswerCount: 4,
              currentQuestionStage: 'completed',
              currentQuestionNumber: null,
              currentQuestionPrompt: null,
              startedAt: '2026-12-07T09:00:00.000Z',
            },
          ]}
          totalCount={1}
          page={1}
          pageSize={10}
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
    expect(screen.getByText('Posisi')).toBeInTheDocument();
    expect(screen.getByText('-')).toBeInTheDocument();
    expect(screen.getByText('29 thn')).toBeInTheDocument();
    expect(screen.getByText('Survei Klinik')).toBeInTheDocument();
    expect(screen.getByText('4 pertanyaan')).toBeInTheDocument();
    expect(screen.getByText('Tanggal')).toBeInTheDocument();
    expect(screen.getByText('Jam')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="table-card"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="table-header"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="table-body"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="skeuomorphic-shelter"]')).toHaveClass('size-12');
    expect(screen.getByRole('link', { name: 'Lihat detail jawaban' })).toHaveAttribute(
      'href',
      '/admin/sessions/11111111-1111-4111-8111-111111111111',
    );
    expect(screen.queryByRole('navigation', { name: 'Navigasi halaman' })).not.toBeInTheDocument();
    expect(container.querySelector('[data-slot="table-card-footer"]')).not.toBeInTheDocument();
    expect(screen.queryByText('Menampilkan 1-1 dari 1 sesi')).not.toBeInTheDocument();
  });

  it('renders pagination navigation and editable page jump when totalPages > 1', () => {
    render(
      <TooltipProvider>
        <AdminSessionsTable
          sessions={[
            {
              id: '11111111-1111-4111-8111-111111111111',
              interviewTitle: 'Survei Klinik',
              status: 'completed',
              respondentName: 'Budi Santoso',
              firstAnswerPreview: 'Pelayanan cepat',
              activeAnswerCount: 4,
              currentQuestionStage: 'completed',
              currentQuestionNumber: null,
              currentQuestionPrompt: null,
              startedAt: '2026-12-07T09:00:00.000Z',
            },
          ]}
          totalCount={15}
          page={1}
          pageSize={10}
          totalPages={2}
          basePath="/admin/sessions"
        />
      </TooltipProvider>,
    );

    expect(screen.getByRole('navigation', { name: 'Navigasi halaman' })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Loncat ke halaman' })).toHaveValue(1);
    expect(screen.getByText('Menampilkan 1-10 dari 15 sesi')).toBeInTheDocument();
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
              currentQuestionStage: 'question',
              currentQuestionNumber: 1,
              currentQuestionPrompt: 'Apa kabar hari ini?',
              startedAt: '2026-12-07T09:00:00.000Z',
            },
            {
              id: '22222222-2222-4222-8222-222222222223',
              presenceKey: 'offline-key-2',
              interviewTitle: 'Survei Klinik',
              status: 'abandoned',
              respondentName: 'Siti',
              firstAnswerPreview: null,
              activeAnswerCount: 3,
              currentQuestionStage: 'review',
              currentQuestionNumber: null,
              currentQuestionPrompt: null,
              startedAt: '2026-12-07T09:05:00.000Z',
            },
          ]}
          totalCount={2}
          page={1}
          pageSize={20}
          totalPages={1}
          basePath="/admin/sessions"
        />
      </TooltipProvider>,
    );

    expect(screen.getByText('Belum selesai')).toBeInTheDocument();
    expect(screen.getByText('Sesi belum berjawab')).toBeInTheDocument();
    expect(screen.getByText('Pertanyaan 1')).toBeInTheDocument();
    expect(screen.getByText('Tahap akhir')).toBeInTheDocument();
  });

  it('renders borderless text+icon Pilih Semua control inside the actions column header and mounts HoldDistortionTableStage', () => {
    const onSelectAllActionHeader = vi.fn();
    const { container } = render(
      <TooltipProvider>
        <AdminSessionsTable
          sessions={[
            {
              id: '11111111-1111-4111-8111-111111111111',
              interviewTitle: 'Survei Klinik',
              status: 'completed',
              respondentName: 'Budi Santoso',
              firstAnswerPreview: 'Pelayanan cepat',
              activeAnswerCount: 4,
              currentQuestionStage: 'completed',
              currentQuestionNumber: null,
              currentQuestionPrompt: null,
              startedAt: '2026-12-07T09:00:00.000Z',
            },
          ]}
          totalCount={1}
          page={1}
          pageSize={10}
          totalPages={1}
          basePath="/admin/sessions"
          onSelectAllActionHeader={onSelectAllActionHeader}
        />
      </TooltipProvider>,
    );

    const header = container.querySelector('[data-slot="table-header"]');
    const selectAllBtn = screen.getByRole('button', { name: 'Pilih Semua' });
    expect(header).toContainElement(selectAllBtn);
    expect(selectAllBtn.className).toContain('bg-transparent');
    expect(selectAllBtn.className).toContain('h-9');
    expect(container.querySelector('[data-slot="hold-distortion-stage"]')).toBeInTheDocument();
    expect(container.querySelector('tr.hold-distortion-target')).toBeInTheDocument();

    fireEvent.click(selectAllBtn);
    expect(onSelectAllActionHeader).toHaveBeenCalledTimes(1);
  });

  it('clamps super-long first answer previews with truncate, max-w cell constraints, and full title tooltips', () => {
    const longAnswer =
      'Saya sangat terkesan dengan pelayanan di stasiun ini tetapi antrean di loket saat jam sibuk pagi hari masih terasa terlalu panjang sehingga membuat jadwal keberangkatan sering terhambat oleh penumpang lain.';
    const { container } = render(
      <TooltipProvider>
        <AdminSessionsTable
          sessions={[
            {
              id: '33333333-3333-4333-8333-333333333333',
              interviewTitle: 'Survei Layanan Transportasi Umum Jabodetabek',
              status: 'completed',
              respondentName: null,
              firstAnswerPreview: longAnswer,
              activeAnswerCount: 1,
              currentQuestionStage: 'completed',
              currentQuestionNumber: null,
              currentQuestionPrompt: null,
              startedAt: '2026-12-07T09:00:00.000Z',
            },
          ]}
          totalCount={1}
          page={1}
          pageSize={10}
          totalPages={1}
          basePath="/admin/sessions"
        />
      </TooltipProvider>,
    );

    const respondentLink = screen.getByRole('link', { name: `“${longAnswer}”` });
    expect(respondentLink).toHaveClass('truncate');
    expect(respondentLink).toHaveAttribute('title', `“${longAnswer}”`);
    const cell = respondentLink.closest('td');
    expect(cell?.className).toContain('overflow-hidden');
    expect(cell?.className).toContain('max-w-');
    expect(container.querySelector('[data-slot="table-container"]')).toBeInTheDocument();
  });
});
