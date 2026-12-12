import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { AppHotkeysProvider } from '@/shared/ui/app-hotkeys-provider';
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

    // 1. Toggle orientation, arrow style via TopperSelectField, visual SVG line pattern, and Animation switch
    for (const heading of ['Diagram', 'Tata Letak', 'Garis & Animasi', 'Kustomisasi', 'Tampilan Studio']) {
      expect(screen.getByText(heading)).not.toHaveClass('uppercase');
    }

    await user.click(screen.getByRole('button', { name: 'Vertikal' }));
    await user.click(screen.getByRole('button', { name: 'Gaya Panah: Ortogonal' }));
    await user.click(await screen.findByRole('radio', { name: /Melengkung/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Gaya Panah: Melengkung' })).toBeInTheDocument();
    });
    const solidPatternBtn = screen.getByRole('button', { name: 'Garis solid' });
    await user.click(solidPatternBtn);
    expect(solidPatternBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Garis putus-putus' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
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
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;

    try {

    const createdAudios: Array<{
      paused: boolean;
      currentTime: number;
      onplaying: (() => void) | null;
      oncanplay: (() => void) | null;
      ontimeupdate: (() => void) | null;
      onended: (() => void) | null;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
      load: ReturnType<typeof vi.fn>;
      removeAttribute: ReturnType<typeof vi.fn>;
    }> = [];

    class MockAudio {
      src: string;
      crossOrigin: string | null = null;
      paused = false;
      currentTime = 0;
      onplaying: (() => void) | null = null;
      oncanplay: (() => void) | null = null;
      ontimeupdate: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn(() => {
        this.paused = true;
      });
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
        promptAudioSrt: '1\n00:00:00,000 --> 00:00:03,000\nHalo pasien Indonesia',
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

    // Start Flow It directly via Header Navbar Play button
    fireEvent.click(screen.getByRole('button', { name: 'Putar Flow It dari navbar' }));
    expect(screen.getByRole('button', { name: 'Hentikan Flow It dari navbar' })).toBeInTheDocument();

    // While loading_audio: edge-flush drawer opens with Mascot stage + bottom Granular pixel indicator ("Memproses audio")
    expect(screen.getAllByText('Memproses audio').length).toBeGreaterThanOrEqual(2);
    const audioNodeCard = baseElement.querySelector(
      '[data-testid="flowchart-node-q_audio"]',
    ) as HTMLElement;
    expect(audioNodeCard.querySelector('.skeleton-shimmer')).not.toBeNull();
    expect(baseElement.querySelector('[data-slot="retro-ghost-stage"]')).not.toBeNull();
    const audioSlot = baseElement.querySelector('[data-slot="flow-it-audio-stage-slot"]') as HTMLElement;
    expect(audioSlot.querySelector('[data-slot="granular-shelter"]')).not.toBeNull();
    expect(baseElement.querySelector('[data-slot="flow-it-top-spectrum"]')).toBeNull();

    const matrixDots = Array.from(
      audioSlot.querySelectorAll('[data-slot="granular-matrix"] span'),
    ) as HTMLSpanElement[];
    expect(matrixDots.length).toBeGreaterThan(0);
    const initialDotColors = matrixDots.map((dot) => dot.style.backgroundColor);

    act(() => {
      vi.advanceTimersByTime(650);
    });

    const animatedDotColors = matrixDots.map((dot) => dot.style.backgroundColor);
    expect(animatedDotColors).not.toEqual(initialDotColors);

    // When audio starts playing: bottom slot morphs into bare white spectrum canvas & never shows redundant top text
    act(() => {
      createdAudios[0]!.currentTime = 0.25;
      createdAudios[0]!.onplaying?.();
      createdAudios[0]!.ontimeupdate?.();
    });
    expect(screen.queryByText(/Memutar audio pertanyaan/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Memproses audio')).not.toBeInTheDocument();
    expect(screen.getByText('Halo')).toBeInTheDocument();
    const topSpectrum = baseElement.querySelector('[data-slot="flow-it-top-spectrum"]') as HTMLElement;
    expect(topSpectrum).not.toBeNull();
    expect(topSpectrum.tagName).toBe('CANVAS');
    const inlineSpectrum = audioNodeCard.querySelector('[data-slot="node-inline-spectrum"]') as HTMLElement;
    expect(inlineSpectrum).not.toBeNull();
    expect(inlineSpectrum.tagName).toBe('CANVAS');

    // Advance into silent binary branch -> hides top-right spectrum drawer and shows "Pilih salah satu."
    act(() => {
      createdAudios[0]!.onended?.();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS + 450);
    });

    expect(screen.queryByText(/Memutar audio pertanyaan/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Memproses audio')).not.toBeInTheDocument();

    const announcerRegion = screen.getByRole('region', { name: 'Pilih salah satu.' });
    expect(announcerRegion).toBeInTheDocument();
    expect(
      within(announcerRegion).getByText('Klik label cabang di kanvas untuk melanjutkan simulasi.'),
    ).toBeInTheDocument();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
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

  it('swaps 2 Shift-selected question nodes via Right-Click menu & top bar button with Undo recovery and adjusts global highlight thickness', async () => {
    const user = userEvent.setup();
    const swapDraft = createEmptyBuilderDraft();
    swapDraft.title = 'Shift Swap Test';
    swapDraft.startId = 'q1';
    swapDraft.questions = [
      { id: 'q1', type: 'open', prompt: 'Pertanyaan Awal', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'q2' },
      { id: 'q2', type: 'open', prompt: 'Pertanyaan Tengah', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'q3' },
      { id: 'q3', type: 'open', prompt: 'Pertanyaan Akhir', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: END_NODE_ID },
    ];

    const { baseElement } = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_shift_swap_test"
        draft={swapDraft}
        onApplyDraft={vi.fn()}
      />,
    );

    const q1Wrapper = baseElement.querySelector('.react-flow__node[data-id="q1"]') as HTMLElement;
    const q3Wrapper = baseElement.querySelector('.react-flow__node[data-id="q3"]') as HTMLElement;
    fireEvent.keyDown(window, { key: 'Shift', code: 'ShiftLeft', shiftKey: true });
    fireEvent.click(q1Wrapper, { shiftKey: true });
    fireEvent.click(q3Wrapper, { shiftKey: true });
    fireEvent.keyUp(window, { key: 'Shift', code: 'ShiftLeft' });

    const twoSelectedRegion = await screen.findByRole('region', { name: '2 node terpilih' });
    expect(within(twoSelectedRegion).getByRole('button', { name: 'Tukar urutan dan posisi node terpilih' })).toBeInTheDocument();

    // Right-clicking either selected card opens unified selection menu with SWAP
    fireEvent.contextMenu(q3Wrapper, { clientX: 280, clientY: 200 });
    const selectionMenu = await screen.findByRole('menu', { name: 'Menu seleksi node flowchart' });
    await user.click(within(selectionMenu).getByRole('menuitem', { name: /Tukar Urutan & Posisi/i }));

    await waitFor(() => {
      const q3Card = baseElement.querySelector('[data-testid="flowchart-node-q3"]') as HTMLElement;
      expect(within(q3Card).getByText('1')).toBeInTheDocument();
    });

    // Global highlight thickness ScrubField updates setting + marks dirty
    const highlightInput = screen.getByRole('spinbutton', { name: 'Ketebalan highlight' });
    await user.click(highlightInput);
    await user.clear(highlightInput);
    await user.type(highlightInput, '6{Enter}');
    await waitFor(() => {
      expect(highlightInput).toHaveValue('6.0');
    });

    // Undo restores previous highlight + original node order step by step
    await user.click(screen.getByRole('button', { name: 'Urungkan' }));
    await waitFor(() => {
      expect(highlightInput).toHaveValue('2.0');
    });
    await user.click(screen.getByRole('button', { name: 'Urungkan' }));
    await waitFor(() => {
      const q1Card = baseElement.querySelector('[data-testid="flowchart-node-q1"]') as HTMLElement;
      expect(within(q1Card).getByText('1')).toBeInTheDocument();
    });
  }, 30_000);

  it('skips close AlertDialog when 0 changes exist, shows agnostic save/discard prompt when dirty, and highlights session-edited nodes', async () => {
    const user = userEvent.setup();
    const initialDraft = createEmptyBuilderDraft();
    initialDraft.title = 'Close Guard & Shader Test';
    initialDraft.startId = 'p1';
    initialDraft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Pertanyaan Satu',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Pertanyaan Dua',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    const onOpenChange = vi.fn();
    const onApplyDraft = vi.fn();

    // Case 1: Closing with zero changes skips confirmation AlertDialog completely
    const cleanRender = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={onOpenChange}
        interviewId="int_clean_close_test"
        draft={initialDraft}
        sessionBaselineQuestions={initialDraft.questions}
        onApplyDraft={onApplyDraft}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Tutup mode flowchart' }));
    expect(screen.queryByRole('heading', { name: 'Simpan perubahan?' })).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    cleanRender.unmount();

    // Case 2: Session baseline differs on p2 -> shader appears on p2 only; new edit triggers agnostic AlertDialog with Save & Discard
    const dirtyBaselineQuestions = initialDraft.questions.map((q) =>
      q.id === 'p2' ? { ...q, prompt: 'Prompt Sebelum Sesi' } : q,
    );
    const onDirtyOpenChange = vi.fn();
    const onDirtyApplyDraft = vi.fn();

    const { baseElement } = render(
      <InterviewFlowchartDialog
        open
        onOpenChange={onDirtyOpenChange}
        interviewId="int_dirty_close_test"
        draft={initialDraft}
        sessionBaselineQuestions={dirtyBaselineQuestions}
        onApplyDraft={onDirtyApplyDraft}
      />,
    );

    const p1Card = baseElement.querySelector('[data-testid="flowchart-node-p1"]') as HTMLElement;
    const p2Card = baseElement.querySelector('[data-testid="flowchart-node-p2"]') as HTMLElement;
    expect(p1Card).not.toHaveAttribute('data-session-edited', 'true');
    expect(p2Card).toHaveAttribute('data-session-edited', 'true');
    expect(p2Card.querySelector('[data-slot="session-edited-shader"]')).not.toBeNull();

    // Make 1 edit on p1 inside Mode Flowchart
    await user.click(screen.getByRole('button', { name: 'Edit pertanyaan #1' }));
    expect(await screen.findByRole('heading', { name: 'Ubah Pertanyaan' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Teks Pertanyaan'), {
      target: { value: 'Pertanyaan Satu Diedit' },
    });
    await user.click(screen.getByRole('button', { name: 'Selesai' }));

    // Now p1 ALSO has session-edited shader
    await waitFor(() => {
      expect(baseElement.querySelector('[data-testid="flowchart-node-p1"]')).toHaveAttribute(
        'data-session-edited',
        'true',
      );
    });

    // Closing triggers agnostic AlertDialog with chevron dropdown detailing what changed
    await user.click(screen.getByRole('button', { name: 'Tutup mode flowchart' }));
    expect(await screen.findByRole('heading', { name: 'Simpan perubahan?' })).toBeInTheDocument();
    expect(screen.getByText(/Terdapat 1 perubahan yang belum disimpan\./i)).toBeInTheDocument();
    expect(screen.queryByText(/mengubah alur atau warna/i)).not.toBeInTheDocument();

    const chevronBtn = screen.getByRole('button', { name: 'Lihat rincian perubahan flowchart' });
    expect(chevronBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(chevronBtn);
    expect(chevronBtn).toHaveAttribute('aria-expanded', 'true');
    const breakdownBox = document.querySelector('[data-slot="flowchart-close-diff-details"]') as HTMLElement;
    expect(breakdownBox).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Pertanyaan #1/i }));
    expect(await screen.findByText('Teks pertanyaan')).toBeInTheDocument();

    // Choosing Simpan saves and closes cleanly
    await user.click(screen.getByRole('button', { name: 'Simpan', hidden: false }));
    await waitFor(() => {
      expect(onDirtyApplyDraft).toHaveBeenCalledTimes(1);
      expect(onDirtyOpenChange).toHaveBeenCalledWith(false);
    });
  }, 30_000);

  it('discards flowchart edits and clears local draft storage when choosing Buang on close AlertDialog', async () => {
    const user = userEvent.setup();
    const draft = createEmptyBuilderDraft();
    draft.title = 'Discard Flowchart Draft Test';
    draft.startId = 'p1';
    draft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Awal',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    const onOpenChange = vi.fn();
    const onApplyDraft = vi.fn();

    render(
      <InterviewFlowchartDialog
        open
        onOpenChange={onOpenChange}
        interviewId="int_discard_close_test"
        draft={draft}
        onApplyDraft={onApplyDraft}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Edit pertanyaan #1' }));
    expect(await screen.findByRole('heading', { name: 'Ubah Pertanyaan' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Teks Pertanyaan'), {
      target: { value: 'Diubah lalu dibuang' },
    });
    await user.click(screen.getByRole('button', { name: 'Selesai' }));

    await user.click(screen.getByRole('button', { name: 'Tutup mode flowchart' }));
    expect(await screen.findByRole('heading', { name: 'Simpan perubahan?' })).toBeInTheDocument();
    expect(screen.getByText(/Terdapat 1 perubahan yang belum disimpan\./i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Buang' }));
    await waitFor(() => {
      expect(onApplyDraft).not.toHaveBeenCalled();
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  }, 30_000);

  it('keeps navbar Putar enabled when unselected (starts at Mulai) and implicitly plays from selected node without changing button label', async () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Implicit Flow From Node Test';
    draft.startId = 'p1';
    draft.questions = [
      { id: 'p1', type: 'open', prompt: 'Pertanyaan Satu', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p2' },
      { id: 'p2', type: 'open', prompt: 'Pertanyaan Dua', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p3' },
      { id: 'p3', type: 'open', prompt: 'Pertanyaan Tiga', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: END_NODE_ID },
    ];

    const { baseElement } = render(
      <AppHotkeysProvider platform="windows">
        <InterviewFlowchartDialog
          open
          onOpenChange={vi.fn()}
          interviewId="int_implicit_selected_start"
          draft={draft}
          onApplyDraft={vi.fn()}
        />
      </AppHotkeysProvider>,
    );

    const playBtn = screen.getByRole('button', { name: 'Putar Flow It dari navbar' });
    expect(playBtn).toBeEnabled();
    expect(playBtn).toHaveTextContent('Putar');

    // Select Node #2 -> button remains implicit "Putar" and plays straight from p2 while dimming Mulai & p1
    const p2Wrapper = baseElement.querySelector('.react-flow__node[data-id="p2"]') as HTMLElement;
    fireEvent.click(p2Wrapper);
    expect(p2Wrapper.className).toContain('selected');
    expect(screen.getByRole('button', { name: 'Putar Flow It dari navbar' })).toHaveTextContent('Putar');

    fireEvent.click(screen.getByRole('button', { name: 'Putar Flow It dari navbar' }));

    await waitFor(() => {
      const p1Node = baseElement.querySelector('[data-testid="flowchart-node-p1"]') as HTMLElement;
      const p2Node = baseElement.querySelector('[data-testid="flowchart-node-p2"]') as HTMLElement;
      const startNode = baseElement.querySelector('[data-testid="flowchart-boundary-start"]') as HTMLElement;
      expect(p1Node.parentElement?.className).toContain('opacity-30');
      expect(startNode.className).toContain('opacity-30');
      expect(p2Node).toHaveAttribute('data-highlight-width');
      expect(p1Node).not.toHaveAttribute('data-highlight-width');
    });

    // Stop simulation, clear node selection via Escape, and verify unselected Putar starts cleanly from p1
    fireEvent.click(screen.getByRole('button', { name: 'Hentikan Flow It dari navbar' }));
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
      fireEvent.keyUp(document, { key: 'Escape', code: 'Escape' });
    });
    await waitFor(() => {
      expect(p2Wrapper.className).not.toContain('selected');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Putar Flow It dari navbar' }));
    await waitFor(() => {
      const p1Node = baseElement.querySelector('[data-testid="flowchart-node-p1"]') as HTMLElement;
      const startNode = baseElement.querySelector('[data-testid="flowchart-boundary-start"]') as HTMLElement;
      expect(p1Node.parentElement?.className).not.toContain('opacity-30');
      expect(startNode.className).not.toContain('opacity-30');
      expect(p1Node).toHaveAttribute('data-highlight-width');
    });
  }, 30_000);
});
