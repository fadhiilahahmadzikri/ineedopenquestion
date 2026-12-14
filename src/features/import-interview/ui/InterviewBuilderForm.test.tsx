import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tabs } from '@/shared/ui/tabs';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { buildStarterJsonTemplate } from '../model/json-template';
import { InterviewActionsMenu } from './InterviewActionsMenu';
import { InterviewBuilderForm } from './InterviewBuilderForm';
import { InterviewDestinationsSection } from './InterviewDestinationsSection';
import { InterviewFlowchartCoordinator } from './InterviewFlowchartCoordinator';
import { InterviewStepperTabs } from './InterviewStepperTabs';

const pushMock = vi.fn();
const refreshMock = vi.fn();
const bulkSrtMock = vi.fn();
const publishMock = vi.fn(async () => ({
  interviewId: '00000000-0000-4000-8000-000000000111',
  slug: 'survei-uji',
  status: 'published',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

vi.mock('../api/interview.client', async () => {
  const actual = await vi.importActual<typeof import('../api/interview.client')>(
    '../api/interview.client',
  );
  return {
    ...actual,
    publishInterviewClient: (...args: unknown[]) => publishMock(...(args as [])),
    deleteInterviewClient: vi.fn(async () => {}),
    checkQuestionAudioSrtFreshnessClient: vi.fn(
      async (items: Array<{ questionId: string; hasSrt: boolean }>) => ({
        results: items.map((item) => ({
          questionId: item.questionId,
          status: item.hasSrt ? ('up_to_date' as const) : ('missing_srt' as const),
          needsRegen: !item.hasSrt,
          reason: item.hasSrt ? 'Sudah sinkron' : 'Belum memiliki subtitle SRT',
        })),
      }),
    ),
    generateQuestionAudioSrtClient: (...args: unknown[]) => bulkSrtMock(...(args as [])),
    fetchInterviewDefinitionClient: vi.fn(async (id: string) => ({
      interviewId: id,
      slug: 'survei-uji',
      title: 'Survei Uji',
      definition: { schemaVersion: 1, slug: 'survei-uji' },
    })),
    updateInterviewStatusClient: vi.fn(async () => ({ id: 'id-1', status: 'archived' })),
  };
});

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
    expect(screen.getByRole('tab', { name: 'Backup Wawancara' })).toBeInTheDocument();

    // General info Topper selectors & toggle-with-adjust UX
    expect(screen.queryByRole('spinbutton', { name: 'Durasi' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bahasa Utama: Bahasa Indonesia' }));
    expect(await screen.findByRole('radiogroup', { name: 'Bahasa Utama' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /English/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Bahasa Utama: English' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Bahasa Utama: English' }));
    await user.click(await screen.findByRole('radio', { name: /Bahasa Indonesia/i }));

    const manualSwitch = screen.getByRole('switch', {
      name: 'Atur perkiraan durasi secara manual',
    });
    expect(manualSwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(manualSwitch);
    expect(await screen.findByText('Perkiraan Durasi Manual')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    await waitFor(() => {
      expect(manualSwitch).toHaveAttribute('aria-checked', 'false');
    });

    await user.click(manualSwitch);
    const manualSpin = await screen.findByRole('spinbutton', { name: 'Durasi' });
    fireEvent.focus(manualSpin);
    fireEvent.change(manualSpin, { target: { value: '9' } });
    fireEvent.blur(manualSpin);
    await user.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => {
      expect(manualSwitch).toHaveAttribute('aria-checked', 'true');
    });
    expect(screen.getByText('Perkiraan durasi diset ke 9 menit.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Batalkan perubahan/i }));
    await user.click(screen.getByRole('button', { name: 'Ya, Batalkan' }));
    await waitFor(() => {
      expect(manualSwitch).toHaveAttribute('aria-checked', 'false');
    });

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
    expect(screen.getByRole('heading', { name: 'Alur Jawaban' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Batas Waktu & Penyimpanan' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Versi Persetujuan/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton', { name: 'Batas rekam' })).not.toBeInTheDocument();

    // Open Batas waktu rekam Topper, test Batal & Simpan
    await user.click(screen.getByRole('button', { name: 'Batas waktu rekam: 90 detik' }));
    const maxSecSpin = await screen.findByRole('spinbutton', { name: 'Batas rekam' });
    expect(maxSecSpin).toHaveValue('90');
    fireEvent.focus(maxSecSpin);
    fireEvent.change(maxSecSpin, { target: { value: '120' } });
    fireEvent.blur(maxSecSpin);
    await user.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Batas waktu rekam: 120 detik' })).toBeInTheDocument();
    });

    // Open Masa simpan data Topper, test Batal & Simpan
    await user.click(screen.getByRole('button', { name: 'Masa simpan data: 365 hari' }));
    const retentionSpin = await screen.findByRole('spinbutton', { name: 'Simpan data' });
    expect(retentionSpin).toHaveValue('365');
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    await waitFor(() => {
      expect(screen.queryByRole('spinbutton', { name: 'Simpan data' })).not.toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Layar Persetujuan Awal' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Halaman Terima Kasih & Suara Penutup' }),
    ).toBeInTheDocument();

    // Cek jawaban sebelumnya via TopperSelectRow
    await user.click(screen.getByRole('button', { name: 'Cek jawaban sebelumnya: Semua pertanyaan' }));
    const skepticismGroup = await screen.findByRole('radiogroup', {
      name: 'Cek Jawaban Sebelumnya',
    });
    expect(
      within(skepticismGroup).getByRole('radio', { name: /Semua pertanyaan/i }),
    ).toHaveAttribute('aria-checked', 'true');
    await user.click(within(skepticismGroup).getByRole('radio', { name: /Atur per pertanyaan/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Aktifkan per item melalui Pengaturan Tambahan di Daftar Pertanyaan/i),
      ).toBeInTheDocument();
    });
    await user.click(
      screen.getByRole('button', { name: 'Cek jawaban sebelumnya: Atur per pertanyaan' }),
    );
    await user.click(
      within(await screen.findByRole('radiogroup', { name: 'Cek Jawaban Sebelumnya' })).getByRole(
        'radio',
        { name: /Semua pertanyaan/i },
      ),
    );

    expect(screen.getByRole('heading', { name: 'Dokumentasi Foto Selfie' })).toBeInTheDocument();
    const endLabelInput = screen.getByLabelText(/Label Tombol Aksi Penutup/i);
    const endUrlInput = screen.getByLabelText(/URL Tombol Aksi Penutup/i);
    expect(endLabelInput.closest('.sm\\:grid-cols-2')).toContainElement(endUrlInput);

    // Kebutuhan Selfie via TopperSelectRow
    await user.click(screen.getByRole('button', { name: 'Kebutuhan Selfie: Nonaktif' }));
    const selfieGroup = await screen.findByRole('radiogroup', { name: 'Kebutuhan Selfie' });
    await user.click(within(selfieGroup).getByRole('radio', { name: /Wajib/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Atur rasio bingkai kamera' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Kebutuhan Selfie: Wajib' }));
    await user.click(
      within(await screen.findByRole('radiogroup', { name: 'Kebutuhan Selfie' })).getByRole(
        'radio',
        { name: /Nonaktif/i },
      ),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Atur rasio bingkai kamera' }),
      ).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Kembali ke Daftar Pertanyaan/i }));
    await user.click(screen.getByRole('button', { name: /Kembali ke Informasi Umum/i }));
    await user.click(screen.getByRole('button', { name: /Batalkan perubahan/i }));
    await user.click(screen.getByRole('button', { name: 'Ya, Batalkan' }));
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
    await user.click(screen.getByRole('button', { name: 'Pilih Semua' }));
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
  }, 45_000);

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
    const animSwitch = screen.getByRole('switch', { name: 'Hidupkan animasi garis' });
    expect(animSwitch).toHaveAttribute('aria-checked', 'true');
    const solidPatternBtn = screen.getByRole('button', { name: 'Garis solid' });
    const dashedPatternBtn = screen.getByRole('button', { name: 'Garis putus-putus' });
    expect(dashedPatternBtn).toHaveAttribute('aria-pressed', 'true');
    expect(solidPatternBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(solidPatternBtn);
    expect(screen.getByRole('button', { name: 'Garis solid' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(animSwitch);
    expect(screen.getByRole('switch', { name: 'Hidupkan animasi garis' })).toHaveAttribute(
      'aria-checked',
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
    expect(screen.getByRole('menuitem', { name: 'Unduh PUML' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kode PUML' }));
    expect(await screen.findByRole('button', { name: 'Copy AI Prompt' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salin PUML' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Impor & Perbarui Alur/i }));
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

    await user.click(await screen.findByRole('button', { name: 'Terapkan Perubahan PUML' }));

    const flowchartToolbar = screen.getByRole('toolbar', {
      name: 'Kontrol riwayat dan simpan flowchart',
    });
    const flowchartSaveBtn = within(flowchartToolbar).getByRole('button', { name: 'Simpan' });
    expect(flowchartSaveBtn).toBeEnabled();

    // Open Color Picker drawer via palette button and confirm picker-only UI without preset swatches
    await user.click(screen.getByRole('button', { name: 'Ubah warna pertanyaan #1' }));
    const colorInput = await screen.findByLabelText('Pilih warna node #1');
    fireEvent.change(colorInput, { target: { value: '#10b981' } });
    expect(screen.getByText('#10b981')).toBeInTheDocument();

    // Open Warna Panah drawer and customize an arrow color
    await user.click(screen.getByRole('button', { name: 'Warna Panah' }));
    const positiveArrowInput = await screen.findByLabelText('Pilih warna panah Cabang Positif');
    fireEvent.change(positiveArrowInput, { target: { value: '#8b5cf6' } });
    expect(screen.getByText('#8b5cf6')).toBeInTheDocument();

    // Trigger Flow It sequential simulation on silent starter template: Pause -> Resume -> Stop works cleanly
    await user.click(screen.getByRole('button', { name: 'Putar simulasi alur (Flow It)' }));
    const pauseFlowBtn = await screen.findByRole('button', {
      name: 'Jeda simulasi alur (Flow It)',
    });
    expect(screen.queryByRole('region', { name: /Pertanyaan #1/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Memutar audio pertanyaan/i)).not.toBeInTheDocument();

    await user.click(pauseFlowBtn);
    const resumeFlowBtn = await screen.findByRole('button', {
      name: 'Lanjutkan simulasi alur (Flow It)',
    });
    expect(screen.getByText('Simulasi dijeda')).toBeInTheDocument();

    await user.click(resumeFlowBtn);
    expect(
      await screen.findByRole('button', { name: 'Jeda simulasi alur (Flow It)' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hentikan Flow It dari navbar' }));
    expect(
      await screen.findByRole('button', { name: 'Putar simulasi alur (Flow It)' }),
    ).toBeInTheDocument();

    // Save buffered edits to form and verify dirty counter & session-edited shader update on InterviewBuilderForm
    await user.click(flowchartSaveBtn);
    expect(screen.getAllByText(/perubahan belum disimpan/i).length).toBeGreaterThanOrEqual(1);
    const closeBtn = screen.getByRole('button', { name: 'Tutup mode flowchart' });
    expect(closeBtn).toBeInTheDocument();

    await user.click(closeBtn);
    // Clean close after Simpan does not trigger AlertDialog; Daftar Pertanyaan shows session-edited shader
    expect(screen.queryByRole('heading', { name: 'Simpan perubahan?' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Daftar Pertanyaan/i }));
    await waitFor(() => {
      expect(document.querySelectorAll('[data-slot="session-edited-shader"]').length).toBeGreaterThanOrEqual(1);
    });
  }, 45_000);

  describe('mobile Android responsive stepper, header import, and on-demand publish drawer', () => {
    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 1024,
      });
    });

    it('renders horizontally scrollable stepper tabs without scrollbar and reveals right chevron cue when overflowing', async () => {
      const user = userEvent.setup();
      const scrollByMock = vi.fn();

      const { container } = render(
        <div className="w-full">
          <TabsExample activeSection="general" />
        </div>,
      );

      const strip = container.querySelector('[data-slot="stepper-scroll-strip"]') as HTMLElement;
      expect(strip).not.toBeNull();
      expect(strip.className).toContain('no-scrollbar');
      expect(strip.className).toContain('overflow-x-auto');

      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 320 });
      Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 640 });
      Object.defineProperty(strip, 'scrollLeft', { configurable: true, writable: true, value: 0 });
      strip.scrollBy = scrollByMock;

      fireEvent.scroll(strip);

      const nextChevronBtn = await screen.findByRole('button', {
        name: 'Geser tab langkah ke kanan',
      });
      expect(nextChevronBtn).toBeInTheDocument();
      await user.click(nextChevronBtn);
      expect(scrollByMock).toHaveBeenCalledWith({ left: 160, behavior: 'smooth' });
    });

    it('moves Import & Share into bottom SnackBar in mobile Edit mode and exposes fluid sticky Import + single SnackBar in Create mode', async () => {
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 390,
      });

      const user = userEvent.setup();
      const initial = buildStarterJsonTemplate();

      const { unmount } = render(
        <TooltipProvider>
          <InterviewFlowchartCoordinator>
            <InterviewBuilderForm
              interviewId="00000000-0000-4000-8000-000000000111"
              initialDefinition={initial}
              availableDestinations={[]}
              editLifecycleMeta={{
                status: 'published',
                visibility: 'public',
                activeShareCount: 0,
                sessionCount: 0,
              }}
            />
          </InterviewFlowchartCoordinator>
        </TooltipProvider>,
      );

      const snackToolbar = screen.getByRole('toolbar', {
        name: 'Bilah navigasi dan aksi formulir',
      });
      expect(
        within(snackToolbar).getByRole('button', { name: 'Menu aksi wawancara' }),
      ).toBeInTheDocument();
      const importTrigger = within(snackToolbar).getByRole('button', {
        name: 'Impor & Patch Massal',
      });
      await user.click(importTrigger);
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Tutup' }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      await user.click(
        within(snackToolbar).getByRole('button', { name: 'Berikutnya: Daftar Pertanyaan' }),
      );
      expect(screen.getByRole('tab', { name: /Daftar Pertanyaan/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await user.click(
        within(snackToolbar).getByRole('button', { name: 'Sebelumnya: Informasi Umum' }),
      );
      expect(screen.getByRole('tab', { name: 'Informasi Umum' })).toHaveAttribute(
        'aria-selected',
        'true',
      );

      const titleInput = screen.getByLabelText(/Judul Wawancara/i);
      titleInput.focus();
      fireEvent.change(titleInput, { target: { value: 'Judul Diubah Android' } });
      expect(screen.queryByRole('dialog', { name: 'Terbitkan & Simpan' })).not.toBeInTheDocument();

      fireEvent.blur(titleInput);
      expect(await screen.findAllByText('1 perubahan belum disimpan')).toHaveLength(1);
      expect(screen.getByRole('button', { name: 'Simpan' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Tutup panel terbitkan dan simpan' }));
      await waitFor(() => {
        expect(document.querySelector('[data-slot="builder-mobile-dock"]')).not.toBeNull();
      });
      expect(document.querySelector('[data-slot="builder-mobile-dock"]')?.className).toContain(
        '4.75rem',
      );
      expect(screen.getAllByText('1 perubahan belum disimpan')).toHaveLength(1);

      unmount();

      render(
        <TooltipProvider>
          <InterviewFlowchartCoordinator>
            <InterviewBuilderForm
              availableDestinations={[]}
              stepperStickyTopClassName="top-0"
            />
          </InterviewFlowchartCoordinator>
        </TooltipProvider>,
      );

      const createSnack = screen.getByRole('toolbar', {
        name: 'Bilah navigasi dan aksi formulir',
      });
      expect(within(createSnack).getByRole('button', { name: 'Impor & Patch Massal' })).toBeInTheDocument();
      expect(within(createSnack).getByRole('button', { name: 'Terbitkan' })).toBeInTheDocument();
      expect(document.querySelector('[data-slot="builder-mobile-dock"]')).toBeNull();
    });
  });

  it('renders real platform logos for Discord, Telegram, Google Drive, and generic webhook destinations', () => {
    const { container } = render(
      <InterviewDestinationsSection
        availableDestinations={[
          {
            id: 'dest-1',
            name: 'Channel Riset',
            platform: 'discord_webhook',
            maskedTarget: 'https://discord.com/api/webhooks/***',
            isEnabled: true,
          },
          {
            id: 'dest-2',
            name: 'Bot Klinik',
            platform: 'telegram_bot',
            maskedTarget: '@klinik_bot',
            isEnabled: true,
          },
          {
            id: 'dest-3',
            name: 'Drive Arsip',
            platform: 'google_drive',
            maskedTarget: 'Folder Riset 2026',
            isEnabled: true,
          },
          {
            id: 'dest-4',
            name: 'Webhook Internal',
            platform: 'generic_webhook',
            maskedTarget: 'https://api.example.com/hook',
            isEnabled: true,
          },
        ]}
        linkedDestinationIds={['dest-1']}
        onToggleDestination={vi.fn()}
      />,
    );

    const discordLogo = container.querySelector(
      '[data-slot="archive-platform-logo"][data-platform="discord_webhook"]',
    );
    const telegramLogo = container.querySelector(
      '[data-slot="archive-platform-logo"][data-platform="telegram_bot"]',
    );
    const driveLogo = container.querySelector(
      '[data-slot="archive-platform-logo"][data-platform="google_drive"]',
    );
    const genericLogo = container.querySelector(
      '[data-slot="archive-platform-logo"][data-platform="generic_webhook"]',
    );

    expect(discordLogo?.querySelector('img')).toHaveAttribute('src', '/brands/discord.svg');
    expect(telegramLogo?.querySelector('img')).toHaveAttribute('src', '/brands/telegram.svg');
    expect(driveLogo?.querySelector('img')).toHaveAttribute('src', '/brands/gdrive.svg');
    expect(genericLogo?.querySelector('svg')).not.toBeNull();
  });

  it('hosts Buat SRT Massal inside Editor Visual & Massal sidebar and runs sequential audio transcription', async () => {
    const user = userEvent.setup();
    const initial = buildStarterJsonTemplate();
    initial.questions = initial.questions.map((q, idx) =>
      idx === 0 && q.type !== 'end'
        ? {
            ...q,
            promptAudioUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
            promptAudioSrt: '',
          }
        : q,
    );

    bulkSrtMock.mockResolvedValue({
      srt: '1\n00:00:00,000 --> 00:00:02,000\nPertanyaan audio pertama',
      cueCount: 1,
      durationSec: 2,
      savedToDb: false,
      cacheKey: 'abcdef1234567890abcdef1234567890',
    });

    render(
      <TooltipProvider>
        <InterviewFlowchartCoordinator>
          <InterviewBuilderForm
            interviewId="00000000-0000-4000-8000-000000000111"
            initialDefinition={initial}
            availableDestinations={[]}
          />
        </InterviewFlowchartCoordinator>
      </TooltipProvider>,
    );

    const sidebarAside = screen.getByText('Editor Visual & Massal').closest('aside');
    expect(sidebarAside).not.toBeNull();
    const srtBtn = within(sidebarAside as HTMLElement).getByRole('button', {
      name: /Buat SRT Massal \(1\)/i,
    });
    expect(srtBtn).toBeEnabled();

    await user.click(srtBtn);
    expect(bulkSrtMock).not.toHaveBeenCalled();
    expect(await screen.findByText('Buat Ulang Subtitle SRT Massal')).toBeInTheDocument();
    const startBulkBtn = await screen.findByRole('button', { name: 'Mulai Proses (1)' });
    await waitFor(() => expect(startBulkBtn).toBeEnabled());
    await user.click(startBulkBtn);

    await waitFor(() => {
      expect(bulkSrtMock).toHaveBeenCalledTimes(1);
    });
    const bulkDialog = screen.getByRole('dialog');
    expect(
      await within(bulkDialog).findByText('Selesai: 1 SRT audio berhasil dibuat berurutan.'),
    ).toBeInTheDocument();
    await user.click(within(bulkDialog).getByRole('button', { name: 'Tutup' }));
    expect(
      await within(sidebarAside as HTMLElement).findByText(
        'Selesai: 1 SRT audio berhasil dibuat berurutan.',
      ),
    ).toBeInTheDocument();
    expect(
      within(sidebarAside as HTMLElement).getByRole('button', {
        name: /Buat Ulang SRT \(1\)/i,
      }),
    ).toBeEnabled();
  });

  it('exposes fluid search trigger beside actions slot, opens right search drawer, switches tabs on jump, auto-scrolls, and shimmers target record', async () => {
    const user = userEvent.setup();
    const initial = buildStarterJsonTemplate();
    const scrollIntoViewMock = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: scrollIntoViewMock,
    });

    const { container } = render(
      <TooltipProvider>
        <InterviewFlowchartCoordinator>
          <InterviewBuilderForm
            interviewId="00000000-0000-4000-8000-000000000111"
            initialDefinition={initial}
            availableDestinations={[]}
            sidebarTopSlot={
              <button type="button" aria-label="Menu aksi wawancara">
                Menu
              </button>
            }
          />
        </InterviewFlowchartCoordinator>
      </TooltipProvider>,
    );

    const stickySidebar = container.querySelector('[data-slot="builder-sticky-sidebar"]') as HTMLElement;
    expect(stickySidebar).not.toBeNull();
    const rightToolbar = stickySidebar.querySelector('[data-slot="builder-right-toolbar"]') as HTMLElement;
    const sidebarScroll = stickySidebar.querySelector('[data-slot="builder-sidebar-scroll"]') as HTMLElement;
    expect(sidebarScroll).toHaveClass('pt-1.5', 'px-1.5', '-mx-1.5');
    expect(within(rightToolbar).queryByRole('button', { name: /Filter tipe pertanyaan/i })).not.toBeInTheDocument();
    expect(within(rightToolbar).queryByRole('button', { name: 'Pilih Semua' })).not.toBeInTheDocument();
    const searchTrigger = within(stickySidebar).getByRole('button', {
      name: 'Cari pertanyaan atau pengaturan formulir',
    });
    expect(searchTrigger).toHaveClass('h-10', 'flex-1', 'min-w-0');
    expect(within(stickySidebar).getByRole('button', { name: 'Menu aksi wawancara' })).toBeInTheDocument();

    // Opens non-blocking bottom-up Search Drawer on bottom-right without clutter subtitle, stats at footer, and dismisses on outside click
    await user.click(searchTrigger);
    expect(await screen.findByRole('heading', { name: 'Pencarian Formulir' })).toBeInTheDocument();
    const drawerEl = screen.getByRole('region', { name: 'Pencarian Formulir' });
    expect(drawerEl).toHaveAttribute('data-direction', 'bottom');
    expect(drawerEl).toHaveAttribute('data-anchor', 'bottom-right');
    expect(within(drawerEl).queryByText(/Cari pertanyaan, bidang, pengaturan/i)).not.toBeInTheDocument();
    expect(drawerEl.querySelector('[data-slot="builder-search-footer"]')).toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', {
      name: 'Cari di seluruh formulir wawancara',
    });
    const firstQuestionId = initial.questions[0]!.id;
    await user.type(searchInput, firstQuestionId);

    const listbox = screen.getByRole('listbox', { name: 'Hasil pencarian terindeks formulir' });
    const matchOption = within(listbox).getAllByRole('option')[0]!;
    await user.click(matchOption);

    // Switches to Daftar Pertanyaan tab, conditionally moves Filter + Pilih Semua to top-right toolbar, removes inline search, and applies skeleton-shimmer highlight
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Daftar Pertanyaan/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      const jumpedRow = container.querySelector(
        `[data-search-target="builder-question-${firstQuestionId}"]`,
      );
      expect(jumpedRow).toHaveAttribute('data-search-highlighted', 'true');
      expect(jumpedRow).toHaveClass('skeleton-shimmer', 'oq-search-jump-shimmer');
    });
    expect(scrollIntoViewMock).toHaveBeenCalled();

    expect(screen.queryByRole('searchbox', { name: 'Cari pertanyaan wawancara' })).not.toBeInTheDocument();
    expect(within(rightToolbar).getByRole('button', { name: /Filter tipe pertanyaan/i })).toBeInTheDocument();
    expect(within(rightToolbar).getByRole('button', { name: 'Pilih Semua' })).toBeInTheDocument();
    const questionSection = container.querySelector('[data-slot="grouped-section"]') as HTMLElement;
    expect(within(questionSection).queryByRole('button', { name: /Filter tipe pertanyaan/i })).not.toBeInTheDocument();
    expect(within(questionSection).queryByRole('button', { name: 'Pilih Semua' })).not.toBeInTheDocument();

    // Search an Advanced setting (Selfie) and jump cross-tab to Pengaturan Lanjutan; question toolbar controls hide again
    await user.clear(searchInput);
    await user.type(searchInput, 'selfie');
    const selfieOption = within(
      screen.getByRole('listbox', { name: 'Hasil pencarian terindeks formulir' }),
    ).getByRole('option', { name: /Kebutuhan Selfie/i });
    await user.click(selfieOption);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Pengaturan Lanjutan' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      const selfieRow = container.querySelector('[data-search-target="builder-adv-selfie"]');
      expect(selfieRow).toHaveAttribute('data-search-highlighted', 'true');
      expect(selfieRow).toHaveClass('skeleton-shimmer', 'oq-search-jump-shimmer');
    });
    expect(within(rightToolbar).queryByRole('button', { name: /Filter tipe pertanyaan/i })).not.toBeInTheDocument();
    expect(within(rightToolbar).queryByRole('button', { name: 'Pilih Semua' })).not.toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Pencarian Formulir' })).not.toBeInTheDocument();
    });
  });

  it('toggles respondent age & opening greeting, expands nested Rincian perubahan accordion, and jumps into QuestionEditorDialog with field shimmer', async () => {
    const user = userEvent.setup();
    const scrollIntoViewMock = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: scrollIntoViewMock,
    });

    const initial = buildStarterJsonTemplate();
    const firstQ = initial.questions[0]!;
    const firstQuestionId = firstQ.id;
    const firstQuestionPrompt = firstQ.type !== 'end' ? firstQ.prompt : '';

    const { container } = render(
      <InterviewBuilderForm
        interviewId="00000000-0000-4000-8000-000000000444"
        initialDefinition={initial}
        availableDestinations={[]}
      />,
    );

    // 1) Toggle Tanyakan umur narasumber on Informasi Umum
    await user.click(screen.getByRole('switch', { name: 'Tanyakan umur narasumber' }));

    // 2) Switch to Pengaturan Lanjutan & enable Sambutan pembuka
    await user.click(screen.getByRole('tab', { name: 'Pengaturan Lanjutan' }));
    await user.click(screen.getByRole('switch', { name: 'Aktifkan sambutan pembuka' }));
    const openingMsg = await screen.findByLabelText('Naskah / Transkrip Pembuka');
    await user.type(openingMsg, 'Halo narasumber.');

    // 3) Edit a question field (timeout) in Daftar Pertanyaan
    await user.click(screen.getByRole('tab', { name: /Daftar Pertanyaan/i }));
    await user.click(
      screen.getByRole('button', { name: new RegExp(firstQuestionPrompt.slice(0, 18), 'i') }),
    );
    const timeoutInput = await screen.findByRole('spinbutton', { name: 'Batas waktu rekam' });
    fireEvent.change(timeoutInput, { target: { value: '45' } });
    fireEvent.blur(timeoutInput);
    await user.click(screen.getByRole('button', { name: 'Selesai' }));

    // Return to Informasi Umum tab before clicking a question diff item to verify cross-tab jump
    await user.click(screen.getByRole('tab', { name: 'Informasi Umum' }));

    // 4) Open Level-1 accordion (neutral outline, not yellow, and dual-kernel sidebar scroll container) -> click Batas waktu rekam
    const stickySidebar = container.querySelector('[data-slot="builder-sticky-sidebar"]') as HTMLElement;
    const sidebarScroll = stickySidebar.querySelector('[data-slot="builder-sidebar-scroll"]') as HTMLElement;
    expect(sidebarScroll).toHaveClass('overflow-y-auto');
    expect(within(sidebarScroll).getByText('Editor Visual & Massal')).toBeInTheDocument();
    expect(within(sidebarScroll).getByText('Terbitkan & Simpan')).toBeInTheDocument();

    const accordionShell = stickySidebar.querySelector('[data-slot="unsaved-changes-accordion"]') as HTMLElement;
    expect(accordionShell.className).not.toMatch(/amber|yellow/i);

    await user.click(within(stickySidebar).getByRole('button', { name: /Rincian perubahan \(4\)/i }));
    await user.click(await within(stickySidebar).findByRole('button', { name: /Pertanyaan #1/i }));
    const timeoutDiffBtn = await within(stickySidebar).findByRole('button', {
      name: /Batas waktu rekam/i,
    });
    await user.click(timeoutDiffBtn);

    // 5) Expect QuestionEditorDialog to open and shimmer the exact field container
    const reopenedTimeout = await screen.findByRole('spinbutton', { name: 'Batas waktu rekam' });
    await waitFor(() => {
      const targetWrapper = reopenedTimeout.closest('[data-modal-field-target="maxAnswerSeconds"]');
      expect(targetWrapper).toHaveAttribute('data-search-highlighted', 'true');
      expect(targetWrapper).toHaveClass('skeleton-shimmer', 'oq-search-jump-shimmer');
    });
    expect(firstQuestionId).toBe('p1');
    expect(scrollIntoViewMock).toHaveBeenCalled();
  }, 30_000);
});

function TabsExample({ activeSection }: { activeSection: 'general' | 'questions' | 'advanced' | 'destinations' }) {
  return (
    <Tabs value={activeSection}>
      <InterviewStepperTabs
        activeSection={activeSection}
        questionCount={4}
      />
    </Tabs>
  );
}
