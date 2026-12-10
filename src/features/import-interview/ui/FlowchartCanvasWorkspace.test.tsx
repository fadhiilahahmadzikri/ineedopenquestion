import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { createEmptyBuilderDraft, END_NODE_ID } from '../model/builder';
import { InterviewFlowchartDialog } from './InterviewFlowchartDialog';

describe('FlowchartCanvasWorkspace studio enhancements', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates nodes via centered bottom Drawer (with audio toggle & editable branches, zero selfie)', async () => {
    const user = userEvent.setup();
    const initialDraft = createEmptyBuilderDraft();
    initialDraft.title = 'Survei Pengalaman Pasien';

    render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_node_drawer_test"
        draft={initialDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Tambah Node' }));
    expect(await screen.findByText('Tambah Node Pertanyaan')).toBeInTheDocument();
    expect(screen.getByText(/Otomatis · p3/i)).toBeInTheDocument();
    expect(screen.queryByText(/selfie|swafoto/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: 'Aktifkan audio pertanyaan' }));
    expect(await screen.findByText(/Audio Suara Pertanyaan/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pertanyaan Pilihan' }));
    expect(screen.getByText('Pesan & Pilihan Percabangan')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Tombol Pilihan 1 (Pro / Ya)'), {
      target: { value: 'Sangat Puas' },
    });
    fireEvent.change(screen.getByLabelText('Teks Pertanyaan'), {
      target: { value: 'Apakah layanan klinik memuaskan?' },
    });
    await user.click(screen.getByRole('button', { name: 'Tambahkan ke Flowchart' }));

    expect(
      await screen.findByText(/Apakah layanan klinik memuaskan\?/i),
    ).toBeInTheDocument();
    expect(screen.getByText('1 belum disimpan')).toBeInTheDocument();
  });

  it('switches orientation, arrow style, resets via Workspace Baru, and previews/jumps history diff on hover', async () => {
    const user = userEvent.setup();
    const initialDraft = createEmptyBuilderDraft();
    initialDraft.title = 'Survei Riwayat Diagram';

    const { baseElement } = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_history_dock_test"
        draft={initialDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Orientasi tata letak: Horizontal' }));
    await user.click(await screen.findByRole('menuitem', { name: /Vertikal/i }));
    expect(
      screen.getByRole('button', { name: 'Orientasi tata letak: Vertikal' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 belum disimpan')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Gaya panah: Ortogonal' }));
    await user.click(await screen.findByRole('menuitem', { name: /Melengkung/i }));
    expect(
      screen.getByRole('button', { name: 'Gaya panah: Melengkung' }),
    ).toBeInTheDocument();
    expect(screen.getByText('2 belum disimpan')).toBeInTheDocument();

    const historyDock = baseElement.querySelector(
      '[data-slot="flowchart-history-dock"]',
    ) as HTMLElement;
    expect(historyDock).not.toBeNull();
    fireEvent.mouseEnter(historyDock);
    const timeline = await screen.findByRole('region', {
      name: 'Linimasa perubahan flowchart',
    });

    const baselineRow = within(timeline).getByRole('button', { name: /#0/i });
    fireEvent.mouseEnter(baselineRow);
    await waitFor(() => {
      expect(within(timeline).getByText('Pratinjau')).toBeInTheDocument();
      expect(baseElement.querySelector('.oq-diff-flicker-node')).not.toBeNull();
    });

    await user.click(baselineRow);
    expect(screen.getByText('Riwayat (2)')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Orientasi tata letak: Horizontal' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Workspace Baru' }));
    expect(
      await screen.findByRole('heading', { name: 'Buat workspace flowchart baru?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Buat Workspace Baru' }));
    expect(screen.getByText('1 belum disimpan')).toBeInTheDocument();
  });

  it('announces binary Flow It branch choices concisely via sliding "Pilih salah satu." drawer', () => {
    vi.useFakeTimers();

    const binaryDraft = createEmptyBuilderDraft();
    binaryDraft.startId = 'q_branch';
    binaryDraft.questions = [
      {
        id: 'q_branch',
        type: 'binary',
        prompt: 'Apakah Anda peserta aktif BPJS?',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Ya',
        positiveNext: END_NODE_ID,
        negativeLabel: 'Tidak',
        negativeNext: END_NODE_ID,
      },
    ];

    render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        draft={binaryDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Putar simulasi alur (Flow It)' }));

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS);
    });

    const announcerRegion = screen.getByRole('region', { name: 'Pilih salah satu.' });
    expect(announcerRegion).toBeInTheDocument();
    expect(
      within(announcerRegion).getByText('Klik label cabang di kanvas untuk melanjutkan simulasi.'),
    ).toBeInTheDocument();
  });
});
