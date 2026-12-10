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
    vi.unstubAllGlobals();
  });

  it('spawns blank orphan node first on Tambah Node, opens Drawer without target selectors, and edits spawned node in place', async () => {
    const user = userEvent.setup();
    const initialDraft = createEmptyBuilderDraft();
    initialDraft.title = 'Survei Pengalaman Pasien';

    const { baseElement } = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_spawn_first_test"
        draft={initialDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    // Header stays uncrowded; Left Bento Tools Sidebar hosts canvas actions inside shell
    expect(
      baseElement.querySelector('[data-slot="bento-workspace-shell"]'),
    ).not.toBeNull();
    expect(
      baseElement.querySelector('[data-slot="bento-workspace-sidebar-left"]'),
    ).toHaveAttribute('data-state', 'open');

    // Clicking Proses (Persegi Panjang) IMMEDIATELY spawns blank orphan p3 on canvas before Drawer submit
    expect(
      baseElement.querySelector('[data-testid="flowchart-boundary-start"]'),
    ).toHaveAttribute('data-shape', 'pill');
    expect(
      baseElement.querySelector('[data-testid="flowchart-boundary-end"]'),
    ).toHaveAttribute('data-shape', 'pill');

    await user.click(screen.getByRole('button', { name: /Proses \(Persegi Panjang\)/i }));
    const spawnedCard = baseElement.querySelector('[data-testid="flowchart-node-p3"]');
    expect(spawnedCard).not.toBeNull();
    expect(spawnedCard).toHaveAttribute('data-shape', 'rectangle');
    expect(within(spawnedCard as HTMLElement).getByText('Terputus')).toBeInTheDocument();

    // Drawer opens for p3 with NO "Hubungkan setelah pertanyaan" connection selector
    expect(await screen.findByText('Edit Node Pertanyaan')).toBeInTheDocument();
    expect(screen.getByText(/Otomatis · p3/i)).toBeInTheDocument();
    expect(screen.queryByText(/Hubungkan setelah pertanyaan/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/selfie|swafoto/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: 'Aktifkan audio pertanyaan' }));
    expect(await screen.findByText(/Audio Suara Pertanyaan/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pertanyaan Pilihan' }));
    expect(screen.getByText('Pesan & Pilihan Percabangan')).toBeInTheDocument();
    expect(screen.queryByText(/Setelah dipilih, lanjut ke/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Tombol Pilihan 1 (Pro / Ya)'), {
      target: { value: 'Sangat Puas' },
    });
    fireEvent.change(screen.getByLabelText('Teks Pertanyaan'), {
      target: { value: 'Apakah layanan klinik memuaskan?' },
    });
    await user.click(screen.getByRole('button', { name: 'Simpan Node' }));

    expect(
      await screen.findByText(/Apakah layanan klinik memuaskan\?/i),
    ).toBeInTheDocument();

    // Neutral dock pill styling without amber/yellow accent
    const dockBtn = screen.getByRole('button', {
      name: /2 belum disimpan, buka pratinjau riwayat/i,
    });
    expect(dockBtn.className).not.toContain('amber');
  }, 30_000);

  it('supports Solid/Dashed + Animation toggles, expandable grouped Right History Sidebar, right-click edge/node menus, and non-bridging deletion', async () => {
    const user = userEvent.setup();
    const chainDraft = createEmptyBuilderDraft();
    chainDraft.title = 'Rantai 5 6 7';
    chainDraft.startId = 'q5';
    chainDraft.questions = [
      {
        id: 'q5',
        type: 'open',
        prompt: 'Langkah Lima',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'q6',
      },
      {
        id: 'q6',
        type: 'open',
        prompt: 'Langkah Enam',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'q7',
      },
      {
        id: 'q7',
        type: 'open',
        prompt: 'Langkah Tujuh',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    const { baseElement } = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_bento_right_click"
        draft={chainDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    // 1. Toggle orientation, arrow style, pattern Solid/Putus-putus, and Animation switch
    await user.click(screen.getByRole('button', { name: 'Vertikal' }));
    await user.click(screen.getByRole('button', { name: 'Melengkung' }));
    await user.click(screen.getByRole('button', { name: 'Solid' }));
    expect(screen.getByRole('button', { name: 'Solid' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('switch', { name: 'Hidupkan animasi garis' }));
    expect(screen.getByRole('switch', { name: 'Hidupkan animasi garis' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByText('4 belum disimpan')).toBeInTheDocument();

    // 2. Open History popper, expand to Right Bento Sidebar, filter & hover diff preview
    const historyDock = baseElement.querySelector(
      '[data-slot="flowchart-history-dock"]',
    ) as HTMLElement;
    fireEvent.mouseEnter(historyDock);
    await screen.findByRole('region', { name: 'Linimasa perubahan flowchart' });
    await user.click(
      screen.getByRole('button', { name: 'Perluas riwayat ke sidebar kanan' }),
    );

    const rightSidebar = baseElement.querySelector(
      '[aria-label="Sidebar riwayat perubahan flowchart"]',
    ) as HTMLElement;
    expect(rightSidebar).toHaveAttribute('data-state', 'open');
    const historyFilterStrip = rightSidebar.querySelector(
      '[data-slot="history-filter-scroll-strip"]',
    ) as HTMLElement;
    expect(historyFilterStrip).not.toBeNull();
    expect(historyFilterStrip.className).toContain('no-scrollbar');
    expect(historyFilterStrip.className).toContain('overflow-x-auto');
    await user.click(within(rightSidebar).getByRole('button', { name: 'Gaya & Warna' }));
    expect(within(rightSidebar).getByText('Pola garis: Solid')).toBeInTheDocument();

    await user.click(within(rightSidebar).getByRole('button', { name: 'Semua' }));
    const baselineRow = within(rightSidebar).getByRole('button', { name: /#0/i });
    const fixedPreviewBar = rightSidebar.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(fixedPreviewBar).not.toBeNull();
    expect(fixedPreviewBar.className).toContain('h-7');
    expect(fixedPreviewBar.className).toContain('shrink-0');
    expect(within(fixedPreviewBar).getByText('Arahkan ke baris untuk pratinjau')).toBeInTheDocument();

    fireEvent.mouseEnter(baselineRow);
    await waitFor(() => {
      expect(baseElement.querySelector('.oq-diff-flicker-node')).not.toBeNull();
    });
    expect(
      within(fixedPreviewBar).queryByText('Arahkan ke baris untuk pratinjau'),
    ).not.toBeInTheDocument();

    const rowsScrollContainer = baselineRow.closest('[class*="overflow-y-auto"]') as HTMLElement;
    fireEvent.mouseLeave(rowsScrollContainer);
    await waitFor(() => {
      expect(baseElement.querySelector('.oq-diff-flicker-node')).toBeNull();
    });
    expect(within(fixedPreviewBar).getByText('Arahkan ke baris untuk pratinjau')).toBeInTheDocument();
    await user.click(baselineRow);
    await user.click(
      within(rightSidebar).getByRole('button', { name: 'Perkecil sidebar riwayat ke popper' }),
    );
    expect(rightSidebar).toHaveAttribute('data-state', 'closed');

    // 3. Right-click diagram node #2 (q6) -> Delete WITHOUT bridging q5 -> q7!
    const q6Card = baseElement.querySelector('[data-testid="flowchart-node-q6"]') as HTMLElement;
    fireEvent.contextMenu(q6Card, { clientX: 300, clientY: 220 });
    const nodeMenu = await screen.findByRole('menu', { name: 'Menu konteks pertanyaan #2' });
    await user.click(within(nodeMenu).getByRole('menuitem', { name: /Hapus Pertanyaan/i }));
    expect(await screen.findByRole('heading', { name: 'Hapus pertanyaan ini?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hapus' }));

    await waitFor(() => {
      expect(baseElement.querySelector('[data-testid="flowchart-node-q6"]')).toBeNull();
    });
    // q5 MUST remain detached (Terputus) and NEVER connected directly to q7!
    const q5Card = baseElement.querySelector('[data-testid="flowchart-node-q5"]') as HTMLElement;
    expect(within(q5Card).getByText('Terputus')).toBeInTheDocument();

    // 4. Right-click q7 node -> "Putus Semua Jalur Keluar" detaches outgoing arrow cleanly
    const q7Card = baseElement.querySelector('[data-testid="flowchart-node-q7"]') as HTMLElement;
    fireEvent.contextMenu(q7Card, { clientX: 400, clientY: 240 });
    const q7Menu = await screen.findByRole('menu', { name: 'Menu konteks pertanyaan #2' });
    await user.click(within(q7Menu).getByRole('menuitem', { name: /Putus Semua Jalur Keluar/i }));
    await waitFor(() => {
      expect(within(q7Card).getByText('Terputus')).toBeInTheDocument();
    });

    // 5. Right-click Mulai boundary node -> opens quick Flow It & Putus Jalur Mulai menu
    const startBtn = screen.getByRole('button', { name: 'Putar simulasi alur (Flow It)' });
    fireEvent.contextMenu(startBtn, { clientX: 120, clientY: 200 });
    const startMenu = await screen.findByRole('menu', { name: 'Menu konteks titik mulai' });
    await user.click(within(startMenu).getByRole('menuitem', { name: /Putus Jalur Mulai/i }));
    await waitFor(() => {
      expect(within(q5Card).getByText('Terputus')).toBeInTheDocument();
    });
  }, 30_000);

  it('displays loading Spinner + card shimmer while initializing audio, inline node spectrum when playing, and binary branch announcer', async () => {
    vi.useFakeTimers();

    const createdAudios: Array<{
      onplaying: (() => void) | null;
      oncanplay: (() => void) | null;
      onended: (() => void) | null;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
      load: ReturnType<typeof vi.fn>;
      removeAttribute: ReturnType<typeof vi.fn>;
    }> = [];

    class MockAudio {
      src: string;
      crossOrigin: string | null = null;
      onplaying: (() => void) | null = null;
      oncanplay: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
      load = vi.fn();
      removeAttribute = vi.fn();
      constructor(src: string) {
        this.src = src;
        createdAudios.push(this);
      }
    }
    vi.stubGlobal('Audio', MockAudio);

    const audioAndBranchDraft = createEmptyBuilderDraft();
    audioAndBranchDraft.startId = 'q_audio';
    audioAndBranchDraft.questions = [
      {
        id: 'q_audio',
        type: 'open',
        prompt: 'Pertanyaan dengan audio',
        helper: '',
        promptAudioUrl: 'https://drive.google.com/file/d/abc123def456/view',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'q_branch',
      },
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

    const { baseElement } = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        draft={audioAndBranchDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Putar simulasi alur (Flow It)' }));

    // While loading_audio: top-right drawer + node card display "Memproses audio..." + shimmer
    expect(screen.getAllByText('Memproses audio...').length).toBeGreaterThanOrEqual(2);
    const audioNodeCard = baseElement.querySelector(
      '[data-testid="flowchart-node-q_audio"]',
    ) as HTMLElement;
    expect(audioNodeCard.querySelector('.skeleton-shimmer')).not.toBeNull();

    // When audio starts playing: active card replaces static "Suara" with inline AudioWaveform
    act(() => {
      createdAudios[0]!.onplaying?.();
    });
    expect(screen.getByText('Memutar audio pertanyaan...')).toBeInTheDocument();
    expect(
      audioNodeCard.querySelector('[data-slot="node-inline-spectrum"]'),
    ).not.toBeNull();

    // Advance into silent binary branch -> hides top-right spectrum drawer and shows "Pilih salah satu."
    act(() => {
      createdAudios[0]!.onended?.();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS + 450);
    });

    expect(screen.queryByText('Memutar audio pertanyaan...')).not.toBeInTheDocument();
    expect(screen.queryByText('Memproses audio...')).not.toBeInTheDocument();

    const announcerRegion = screen.getByRole('region', { name: 'Pilih salah satu.' });
    expect(announcerRegion).toBeInTheDocument();
    expect(
      within(announcerRegion).getByText('Klik label cabang di kanvas untuk melanjutkan simulasi.'),
    ).toBeInTheDocument();
  });

  it('supports Figma/Draw.io cursor toggle and batch-deletes selected question nodes with Ctrl+Z recovery', async () => {
    const user = userEvent.setup();
    const multiDraft = createEmptyBuilderDraft();
    multiDraft.title = 'Batch Selection Test';
    multiDraft.startId = 'q1';
    multiDraft.questions = [
      { id: 'q1', type: 'open', prompt: 'Pertanyaan Satu', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'q2' },
      { id: 'q2', type: 'open', prompt: 'Pertanyaan Dua', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'q3' },
      { id: 'q3', type: 'open', prompt: 'Pertanyaan Tiga', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'q4' },
      { id: 'q4', type: 'open', prompt: 'Pertanyaan Empat', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'q5' },
      { id: 'q5', type: 'open', prompt: 'Pertanyaan Lima', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: END_NODE_ID },
    ];

    const { baseElement } = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_batch_select_test"
        draft={multiDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    const selectModeBtn = screen.getByRole('button', { name: 'Mode pilih dan blok seleksi (V)' });
    const handModeBtn = screen.getByRole('button', { name: 'Mode geser kanvas (H)' });
    expect(selectModeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(handModeBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(handModeBtn);
    expect(handModeBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(document, { key: 'v', code: 'KeyV' });
    fireEvent.keyUp(document, { key: 'v', code: 'KeyV' });
    expect(selectModeBtn).toHaveAttribute('aria-pressed', 'true');

    const wrappers = Array.from(
      baseElement.querySelectorAll('.react-flow__node-question'),
    ) as HTMLElement[];
    expect(wrappers.length).toBe(5);

    // Select first 4 question nodes sequentially with Shift held down
    fireEvent.keyDown(window, { key: 'Shift', code: 'ShiftLeft', shiftKey: true });
    for (const wrapper of wrappers.slice(0, 4)) {
      fireEvent.click(wrapper, { shiftKey: true });
    }
    fireEvent.keyUp(window, { key: 'Shift', code: 'ShiftLeft' });
    expect(baseElement.querySelectorAll('.react-flow__node-question.selected').length).toBe(4);

    const selectionRegion = await screen.findByRole('region', { name: '4 node terpilih' });
    expect(selectionRegion).toBeInTheDocument();

    // Pressing Backspace batch-deletes all 4 selected nodes atomically in one Undo-able step
    fireEvent.keyDown(document, { key: 'Backspace', code: 'Backspace' });
    fireEvent.keyUp(document, { key: 'Backspace', code: 'Backspace' });

    await waitFor(() => {
      expect(baseElement.querySelectorAll('.react-flow__node-question').length).toBe(1);
      expect(baseElement.querySelector('[data-testid="flowchart-node-q5"]')).not.toBeNull();
    });

    // Undo restores all 4 nodes atomically
    await user.click(screen.getByRole('button', { name: 'Urungkan' }));
    await waitFor(() => {
      expect(baseElement.querySelectorAll('.react-flow__node-question').length).toBe(5);
    });
  }, 30_000);
});
