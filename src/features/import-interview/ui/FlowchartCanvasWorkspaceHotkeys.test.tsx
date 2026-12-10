import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { AppHotkeysProvider } from '@/shared/ui/app-hotkeys-provider';
import { HotkeyCheatSheetDialog } from '@/shared/ui/hotkey-cheat-sheet-dialog';
import { useHotkeyCheatSheetControl } from '@/shared/ui/app-hotkeys-provider';
import { createEmptyBuilderDraft, END_NODE_ID } from '../model/builder';
import { InterviewFlowchartDialog } from './InterviewFlowchartDialog';

function FlowchartStudioTestHarness({
  interviewId,
  draft,
  onApplyDraft = vi.fn(),
}: {
  interviewId: string;
  draft: ReturnType<typeof createEmptyBuilderDraft>;
  onApplyDraft?: (nextDraft: ReturnType<typeof createEmptyBuilderDraft>) => void;
}) {
  const cheat = useHotkeyCheatSheetControl();
  return (
    <>
      <InterviewFlowchartDialog
        open
        onOpenChange={vi.fn()}
        interviewId={interviewId}
        draft={draft}
        onApplyDraft={onApplyDraft}
      />
      <HotkeyCheatSheetDialog
        open={cheat.open}
        onOpenChange={cheat.setOpen}
        suspendCharacterKeys={cheat.suspendCharacterKeys}
        onSuspendCharacterKeysChange={cheat.setSuspendCharacterKeys}
      />
    </>
  );
}

function buildMultiNodeScientificDraft() {
  const draft = createEmptyBuilderDraft();
  draft.title = 'Riset Ilmiah Layanan Kesehatan';
  draft.startId = 'q1';
  draft.questions = [
    {
      id: 'q1',
      type: 'open',
      prompt:
        'Jelaskan secara terperinci pengalaman Anda saat pertama kali melakukan pendaftaran rujukan pasien rawat inap di loket administrasi.',
      helper: '',
      promptAudioUrl: '',
      optional: false,
      maxAnswerSeconds: 120,
      next: 'q2',
    },
    {
      id: 'q2',
      type: 'binary',
      prompt: 'Apakah petugas menjelaskan estimasi waktu tunggu tindakan secara transparan?',
      helper: '',
      promptAudioUrl: '',
      positiveLabel: 'Ya',
      positiveNext: END_NODE_ID,
      negativeLabel: 'Tidak',
      negativeNext: END_NODE_ID,
    },
  ];
  return draft;
}

describe('FlowchartCanvasWorkspace hotkeys, view modes, GTA minimap & pane menu', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('supports SelectAll, Copy/Paste/Duplicate, Cut, Undo/Redo, Arrow nudge & Mod+S save', async () => {
    const onApplyDraft = vi.fn<(nextDraft: ReturnType<typeof createEmptyBuilderDraft>) => void>();
    const draft = buildMultiNodeScientificDraft();

    const { baseElement } = render(
      <AppHotkeysProvider platform="windows">
        <FlowchartStudioTestHarness
          interviewId="int_hotkeys_tier1"
          draft={draft}
          onApplyDraft={onApplyDraft}
        />
      </AppHotkeysProvider>,
    );

    const q1Wrapper = baseElement.querySelector(
      '.react-flow__node[data-id="q1"]',
    ) as HTMLElement;
    expect(q1Wrapper).not.toBeNull();
    fireEvent.click(q1Wrapper);
    expect(q1Wrapper.className).toContain('selected');

    // Mod+C + Mod+V clones q1 -> p3 at offset coordinates
    act(() => {
      fireEvent.keyDown(document, { key: 'c', code: 'KeyC', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'c', code: 'KeyC', ctrlKey: true });
      fireEvent.keyDown(document, { key: 'v', code: 'KeyV', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'v', code: 'KeyV', ctrlKey: true });
    });

    await waitFor(() => {
      expect(baseElement.querySelector('[data-testid="flowchart-node-p3"]')).not.toBeNull();
    });

    // Mod+D duplicates selected node -> p4
    act(() => {
      fireEvent.keyDown(document, { key: 'd', code: 'KeyD', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'd', code: 'KeyD', ctrlKey: true });
    });

    await waitFor(() => {
      expect(baseElement.querySelector('[data-testid="flowchart-node-p4"]')).not.toBeNull();
    });

    // ArrowRight & Shift+ArrowRight nudge newly selected node cleanly inside history
    const p4WrapperBefore = baseElement.querySelector(
      '.react-flow__node[data-id="p4"]',
    ) as HTMLElement;
    const initialTransform = p4WrapperBefore.style.transform;

    act(() => {
      fireEvent.keyDown(document, { key: 'ArrowRight', code: 'ArrowRight' });
      fireEvent.keyUp(document, { key: 'ArrowRight', code: 'ArrowRight' });
    });
    await waitFor(() => {
      expect(p4WrapperBefore.style.transform).toBe('translate(285px, 56px)');
    });

    act(() => {
      fireEvent.keyDown(document, { key: 'ArrowRight', code: 'ArrowRight', shiftKey: true });
      fireEvent.keyUp(document, { key: 'ArrowRight', code: 'ArrowRight', shiftKey: true });
    });
    await waitFor(() => {
      expect(p4WrapperBefore.style.transform).toBe('translate(295px, 56px)');
    });

    // Two Mod+Z presses reverse the 10px then 1px nudges back to exact initial position
    act(() => {
      fireEvent.keyDown(document, { key: 'z', code: 'KeyZ', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'z', code: 'KeyZ', ctrlKey: true });
    });
    await waitFor(() => {
      expect(p4WrapperBefore.style.transform).toBe('translate(285px, 56px)');
    });

    act(() => {
      fireEvent.keyDown(document, { key: 'z', code: 'KeyZ', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'z', code: 'KeyZ', ctrlKey: true });
    });
    await waitFor(() => {
      expect(p4WrapperBefore.style.transform).toBe(initialTransform);
    });

    // Mod+X cuts p4 cleanly
    act(() => {
      fireEvent.keyDown(document, { key: 'x', code: 'KeyX', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'x', code: 'KeyX', ctrlKey: true });
    });

    await waitFor(() => {
      expect(baseElement.querySelector('[data-testid="flowchart-node-p4"]')).toBeNull();
    });

    // Mod+A selects all elements including boundary & question nodes
    act(() => {
      fireEvent.keyDown(document, { key: 'a', code: 'KeyA', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'a', code: 'KeyA', ctrlKey: true });
    });
    await waitFor(() => {
      expect(baseElement.querySelectorAll('.react-flow__node.selected').length).toBeGreaterThanOrEqual(4);
    });

    // Mod+S saves workspace draft via handleSaveToForm
    act(() => {
      fireEvent.keyDown(document, { key: 's', code: 'KeyS', ctrlKey: true });
      fireEvent.keyUp(document, { key: 's', code: 'KeyS', ctrlKey: true });
    });
    expect(onApplyDraft).toHaveBeenCalledTimes(1);
    const savedArg = onApplyDraft.mock.calls[0]?.[0];
    expect(savedArg?.questions.some((q) => q.id === 'p3')).toBe(true);
    expect(FLOWCHART_SIMULATION_CONFIG.PASTE_OFFSET_PX).toBeGreaterThan(0);
  }, 30_000);

  it('switches Simple scientific view (V S), Clean canvas view (V C / Esc / Pane Menu), and Peta Kanvas overview (M)', async () => {
    const user = userEvent.setup();
    const draft = buildMultiNodeScientificDraft();

    const { baseElement, unmount } = render(
      <AppHotkeysProvider platform="windows">
        <FlowchartStudioTestHarness interviewId="int_view_minimap_test" draft={draft} />
      </AppHotkeysProvider>,
    );

    // 1. Peta Kanvas starts visible above bottom-left controls with real SVG edges and no text overlay badge
    const overviewRegion = screen.getByRole('region', {
      name: 'Peta kanvas navigasi flowchart',
    });
    expect(overviewRegion).toBeInTheDocument();
    expect(within(overviewRegion).queryByText('Peta Kanvas')).not.toBeInTheDocument();
    const minimapEdgesSvg = overviewRegion.querySelector('[data-testid="flowchart-minimap-edges"]');
    expect(minimapEdgesSvg).not.toBeNull();
    expect(minimapEdgesSvg?.querySelectorAll('path[d^="M"]').length).toBeGreaterThan(0);

    // [KeyM] toggles Peta Kanvas visibility
    act(() => {
      fireEvent.keyDown(document, { key: 'm', code: 'KeyM' });
      fireEvent.keyUp(document, { key: 'm', code: 'KeyM' });
    });
    expect(
      screen.queryByRole('region', { name: 'Peta kanvas navigasi flowchart' }),
    ).not.toBeInTheDocument();

    act(() => {
      fireEvent.keyDown(document, { key: 'm', code: 'KeyM' });
      fireEvent.keyUp(document, { key: 'm', code: 'KeyM' });
    });
    expect(screen.getByRole('region', { name: 'Peta kanvas navigasi flowchart' })).toBeInTheDocument();

    // 2. Sequence V then S toggles Scientific Simple view (no numbers, no "Suara", no ellipsis)
    const q1Card = baseElement.querySelector('[data-testid="flowchart-node-q1"]') as HTMLElement;
    expect(q1Card).toHaveAttribute('data-view-mode', 'standard');
    expect(within(q1Card).getByText('Suara')).toBeInTheDocument();

    act(() => {
      fireEvent.keyDown(document, { key: 'v', code: 'KeyV' });
      fireEvent.keyUp(document, { key: 'v', code: 'KeyV' });
      fireEvent.keyDown(document, { key: 's', code: 'KeyS' });
      fireEvent.keyUp(document, { key: 's', code: 'KeyS' });
    });

    await waitFor(() => {
      expect(q1Card).toHaveAttribute('data-view-mode', 'simple');
    });
    expect(within(q1Card).queryByText('Suara')).not.toBeInTheDocument();
    expect(within(q1Card).queryByText('1')).not.toBeInTheDocument();
    expect(within(q1Card).getByText(draft.questions[0]!.prompt)).toBeInTheDocument();

    // 3. Sequence V then C enters Clean canvas view hiding top header, sidebars & bottom toolbars
    act(() => {
      fireEvent.keyDown(document, { key: 'v', code: 'KeyV' });
      fireEvent.keyUp(document, { key: 'v', code: 'KeyV' });
      fireEvent.keyDown(document, { key: 'c', code: 'KeyC' });
      fireEvent.keyUp(document, { key: 'c', code: 'KeyC' });
    });

    await waitFor(() => {
      expect(screen.queryByLabelText('Bilah alat kanvas flowchart')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Mode kursor kanvas')).not.toBeInTheDocument();
      expect(screen.queryByRole('toolbar', { name: 'Kontrol riwayat dan simpan flowchart' })).not.toBeInTheDocument();
    });

    // Right-clicking empty canvas opens Menu Kanvas with Keluar dari Mode Clean
    const pane = baseElement.querySelector('.react-flow__pane') as HTMLElement;
    fireEvent.contextMenu(pane, { clientX: 280, clientY: 220 });
    const paneMenu = await screen.findByRole('menu', { name: 'Menu konteks kanvas flowchart' });
    await user.click(within(paneMenu).getByRole('menuitem', { name: /Keluar dari Mode Clean/i }));

    await waitFor(() => {
      expect(screen.getByLabelText('Bilah alat kanvas flowchart')).toBeInTheDocument();
      expect(screen.getByLabelText('Mode kursor kanvas')).toBeInTheDocument();
    });

    // Re-enter Clean mode and verify single Escape restores chrome instead of dismissing studio
    act(() => {
      fireEvent.keyDown(document, { key: 'v', code: 'KeyV' });
      fireEvent.keyUp(document, { key: 'v', code: 'KeyV' });
      fireEvent.keyDown(document, { key: 'c', code: 'KeyC' });
      fireEvent.keyUp(document, { key: 'c', code: 'KeyC' });
    });
    await waitFor(() => {
      expect(screen.queryByLabelText('Bilah alat kanvas flowchart')).not.toBeInTheDocument();
    });

    act(() => {
      fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
      fireEvent.keyUp(document, { key: 'Escape', code: 'Escape' });
    });
    await waitFor(() => {
      expect(screen.getByLabelText('Bilah alat kanvas flowchart')).toBeInTheDocument();
    });

    // Remounting preserves persisted Simple view mode via localStorage
    unmount();
    const remount = render(
      <AppHotkeysProvider platform="windows">
        <FlowchartStudioTestHarness interviewId="int_view_minimap_test" draft={draft} />
      </AppHotkeysProvider>,
    );
    expect(remount.baseElement.querySelector('[data-testid="flowchart-node-q1"]')).toHaveAttribute(
      'data-view-mode',
      'simple',
    );
  }, 30_000);

  it('suspends canvas hotkeys when subdialogs or Cheat Sheet open exclusively and opens Cheat Sheet via ?', async () => {
    const draft = buildMultiNodeScientificDraft();

    const { baseElement } = render(
      <AppHotkeysProvider platform="windows">
        <FlowchartStudioTestHarness interviewId="int_scope_isolation_test" draft={draft} />
      </AppHotkeysProvider>,
    );

    const q1Wrapper = baseElement.querySelector(
      '.react-flow__node[data-id="q1"]',
    ) as HTMLElement;
    fireEvent.click(q1Wrapper);

    // Open Cheat Sheet with Shift+/ ('?') inside Flowchart Studio
    act(() => {
      fireEvent.keyDown(document, { key: '?', code: 'Slash', shiftKey: true });
      fireEvent.keyUp(document, { key: '?', code: 'Slash', shiftKey: true });
    });
    expect(await screen.findByText('Pintasan Keyboard Aplikasi')).toBeInTheDocument();

    // While Cheat Sheet exclusive scope is open, Backspace & Mod+A must NOT touch canvas nodes!
    act(() => {
      fireEvent.keyDown(document, { key: 'Backspace', code: 'Backspace' });
      fireEvent.keyUp(document, { key: 'Backspace', code: 'Backspace' });
    });
    expect(baseElement.querySelector('[data-testid="flowchart-node-q1"]')).not.toBeNull();
  }, 30_000);
});
