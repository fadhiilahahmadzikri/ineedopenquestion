import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { buildStarterJsonTemplate } from '../model/json-template';
import { InterviewActionsMenu } from './InterviewActionsMenu';
import { InterviewBuilderForm } from './InterviewBuilderForm';
import { InterviewFlowchartCoordinator } from './InterviewFlowchartCoordinator';

const pushMock = vi.fn();
const refreshMock = vi.fn();
const publishMock = vi.fn(async () => ({
  interviewId: '00000000-0000-4000-8000-000000000111',
  slug: 'survei-uji',
  status: 'published',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

vi.mock('../api/interview.client', () => ({
  publishInterviewClient: (...args: unknown[]) => publishMock(...(args as [])),
  deleteInterviewClient: vi.fn(async () => {}),
  updateInterviewStatusClient: vi.fn(async () => ({ id: 'id-1', status: 'archived' })),
}));

describe('InterviewBuilderForm section tabs, sticky JSON card, and validation', () => {
  it('renders visual section tabs without outer Editor Visual tab, supports opening Impor & Patch JSON modal from tray, and confirms save via AlertDialog', async () => {
    const user = userEvent.setup();
    const initial = buildStarterJsonTemplate();

    render(
      <InterviewBuilderForm
        interviewId="00000000-0000-4000-8000-000000000111"
        initialDefinition={initial}
        availableDestinations={[]}
      />,
    );

    expect(screen.queryByRole('tab', { name: 'Editor Visual' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Informasi Umum' })).toBeInTheDocument();
    const questionsTab = screen.getByRole('tab', { name: /Daftar Pertanyaan/i });
    expect(questionsTab).toBeInTheDocument();
    const stickyTabsContainer = questionsTab.closest('div[class*="sticky"]');
    expect(stickyTabsContainer).not.toBeNull();
    expect(stickyTabsContainer?.className).toContain('sticky');
    expect(stickyTabsContainer?.className).toContain('z-20');
    expect(stickyTabsContainer?.className).toContain('top-14');
    expect(screen.getByRole('tab', { name: 'Pengaturan Lanjutan' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tujuan Pengiriman Audio' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lanjut ke Daftar Pertanyaan/i }));
    expect(screen.getByRole('tab', { name: /Daftar Pertanyaan/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const groupedListEl = document.querySelector('[data-slot="grouped-list"]');
    expect(groupedListEl?.className).toContain('isolate');
    expect(groupedListEl?.className).toContain('z-0');
    await user.click(screen.getByRole('button', { name: /Lanjut ke Pengaturan Lanjutan/i }));
    expect(screen.getByRole('tab', { name: 'Pengaturan Lanjutan' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Batas Waktu & Retensi' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Versi Persetujuan/i)).not.toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Batas rekam' })).toHaveValue('90');
    expect(screen.getByRole('spinbutton', { name: 'Simpan data' })).toHaveValue('365');
    expect(screen.getByRole('heading', { name: 'Layar Persetujuan Awal' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Alur Jawaban' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dokumentasi Foto Selfie' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Halaman Terima Kasih' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Suara Penutup' })).toBeInTheDocument();
    const endLabelInput = screen.getByLabelText(/Label Tombol Aksi Penutup/i);
    const endUrlInput = screen.getByLabelText(/URL Tombol Aksi Penutup/i);
    expect(endLabelInput.closest('.sm\\:grid-cols-2')).toContainElement(endUrlInput);
    await user.click(screen.getByRole('radio', { name: 'Wajib' }));
    expect(screen.getByRole('button', { name: 'Atur rasio bingkai kamera' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Nonaktif' }));
    expect(screen.queryByRole('button', { name: 'Atur rasio bingkai kamera' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Kembali ke Daftar Pertanyaan/i }));
    await user.click(screen.getByRole('button', { name: /Kembali ke Informasi Umum/i }));
    expect(screen.getByRole('tab', { name: 'Informasi Umum' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Impor & Patch Massal' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tutup' }));

    expect(screen.queryByText('Terbitkan & Simpan')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Simpan' })).not.toBeInTheDocument();

    const descInput = screen.getByLabelText(/Deskripsi Singkat/i);
    fireEvent.change(descInput, { target: { value: 'a'.repeat(350) } });
    fireEvent.blur(descInput);
    expect(descInput).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByText('1 perubahan belum disimpan').length).toBeGreaterThanOrEqual(1);

    const topSaveBtn = await screen.findByRole('button', { name: 'Simpan' });
    expect(topSaveBtn).toBeInTheDocument();

    const titleInput = screen.getByLabelText(/Judul Wawancara/i);
    await user.clear(titleInput);
    expect(screen.queryByText('Judul wawancara wajib diisi.')).not.toBeInTheDocument();

    fireEvent.blur(titleInput);
    expect(await screen.findByText('Judul wawancara wajib diisi.')).toBeInTheDocument();
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');

    await user.type(titleInput, 'Survei Uji Baru');
    expect(screen.queryByText('Judul wawancara wajib diisi.')).not.toBeInTheDocument();
    expect(screen.getAllByText('2 perubahan belum disimpan').length).toBeGreaterThanOrEqual(1);

    await user.click(topSaveBtn);
    expect(publishMock).not.toHaveBeenCalled();
    expect(await screen.findByText('Simpan perubahan?')).toBeInTheDocument();

    const dialogButtons = screen.getAllByRole('button', { name: 'Simpan' });
    const confirmButton = dialogButtons[dialogButtons.length - 1]!;
    await user.click(confirmButton);

    expect(publishMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/perubahan belum disimpan/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Terbitkan & Simpan')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lanjut ke Daftar Pertanyaan/i }));
    await user.click(screen.getByRole('button', { name: 'Pilih Massal' }));
    await user.click(screen.getByRole('checkbox', { name: 'Pilih pertanyaan 2' }));

    const selectedIndicators = await screen.findAllByText('1 pertanyaan dipilih');
    expect(selectedIndicators.length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: /Ubah ke Nonaktif \(1\)/i }));

    expect(screen.getByText('Nonaktif')).toBeInTheDocument();
    expect(screen.getAllByText('1 perubahan belum disimpan').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /Batalkan perubahan \(1\)/i }));
    expect(await screen.findByText('Batalkan semua perubahan?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ya, Batalkan' }));

    expect(screen.queryByText(/perubahan belum disimpan/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Terbitkan & Simpan')).not.toBeInTheDocument();
  });

  it('opens Mode Flowchart canvas modal via header MoreVert menu and exposes PNG/SVG downloads', async () => {
    const user = userEvent.setup();
    const initial = buildStarterJsonTemplate();

    render(
      <TooltipProvider>
        <InterviewFlowchartCoordinator>
          <InterviewActionsMenu
            interviewId="00000000-0000-4000-8000-000000000111"
            slug={initial.slug}
            title={initial.title}
            status="published"
            sessionCount={0}
            isEditMode
          />
          <InterviewBuilderForm
            interviewId="00000000-0000-4000-8000-000000000111"
            initialDefinition={initial}
            availableDestinations={[]}
          />
        </InterviewFlowchartCoordinator>
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu aksi wawancara' }));
    await user.click(await screen.findByRole('menuitem', { name: /Mode Flowchart/i }));

    const flowchartHeading = await screen.findByRole('heading', { name: 'Mode Flowchart' });
    expect(flowchartHeading).toBeInTheDocument();
    const headerRow = flowchartHeading.closest('div')?.parentElement;
    expect(headerRow?.className).toContain('md:flex-nowrap');
    expect(flowchartHeading.closest('div')?.className).toContain('min-w-0');
    expect(flowchartHeading.closest('div')?.className).toContain('flex-1');
    expect(screen.getByText('Atur alur dan urutan pertanyaan secara visual.')).toHaveClass(
      'truncate',
    );
    const animToggle = screen.getByRole('button', { name: 'Tali: Animasi' });
    expect(animToggle.parentElement?.className).toContain('shrink-0');
    expect(animToggle.className).toContain('min-w-[122px]');
    expect(animToggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(animToggle);
    expect(screen.getByRole('button', { name: 'Tali: Solid' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Rapikan' })).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Edit pertanyaan #1' }));
    expect(await screen.findByRole('heading', { name: 'Ubah Pertanyaan' })).toBeInTheDocument();
    const qPromptInput = screen.getByLabelText('Teks Pertanyaan');
    fireEvent.change(qPromptInput, { target: { value: 'Teks baru dari mode flowchart' } });
    const doneButtons = screen.getAllByRole('button', { name: 'Selesai' });
    await user.click(doneButtons[doneButtons.length - 1]!);
    expect(
      (await screen.findAllByText(/Teks baru dari mode flowchart/i)).length,
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Hapus pertanyaan #1' }));
    expect(await screen.findByRole('heading', { name: 'Hapus pertanyaan ini?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Batal' }));

    await user.click(screen.getByRole('button', { name: 'Unduh' }));
    expect(await screen.findByRole('menuitem', { name: 'Unduh PNG' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Unduh SVG' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kode PUML' }));
    expect(await screen.findByRole('button', { name: 'Copy AI Prompt' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salin PUML' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Impor & Rekonsiliasi/i }));
    const pumlInput = await screen.findByLabelText('Tempel kode PlantUML hasil edit');
    fireEvent.change(pumlInput, {
      target: {
        value: `@startuml
title ${initial.title}
[*] --> p1
state "Pertanyaan pembuka" as p1 <<open>>
state "Pertanyaan tambahan dari AI" as p_ai <<open>>
p1 --> p_ai
p_ai --> [*]
@enduml`,
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Terapkan Rekonsiliasi' }));
    expect(screen.getAllByText(/perubahan belum disimpan/i).length).toBeGreaterThanOrEqual(1);
  });
});
