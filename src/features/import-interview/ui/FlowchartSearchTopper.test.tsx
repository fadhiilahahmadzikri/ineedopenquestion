import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppHotkeysProvider } from '@/shared/ui/app-hotkeys-provider';
import { createEmptyBuilderDraft, END_NODE_ID } from '../model/builder';
import {
  filterFlowchartSearchResults,
  indexFlowchartQuestions,
} from '../model/flowchart-search';
import { InterviewFlowchartDialog } from './InterviewFlowchartDialog';

function buildSearchableDraft() {
  const draft = createEmptyBuilderDraft();
  draft.title = 'Kuesioner Pencarian Diagram';
  draft.startId = 'q1';
  draft.questions = [
    {
      id: 'q1',
      type: 'open',
      prompt: 'Bagaimana pengalaman Anda saat registrasi pasien?',
      helper: 'Sebutkan kendala antrean',
      promptAudioUrl: '',
      optional: false,
      maxAnswerSeconds: 60,
      next: 'q2',
    },
    {
      id: 'q2',
      type: 'binary',
      prompt: 'Apakah Anda menerima resep obat dengan jelas?',
      helper: 'Konfirmasi petugas apotek',
      promptAudioUrl: 'https://cdn.example.com/q2.mp3',
      positiveLabel: 'Ya',
      positiveNext: 'q3',
      negativeLabel: 'Belum',
      negativeNext: END_NODE_ID,
    },
    {
      id: 'q3',
      type: 'open',
      prompt: 'Saran tambahan untuk pelayanan dokter jaga',
      helper: '',
      promptAudioUrl: '',
      optional: true,
      maxAnswerSeconds: 90,
      next: END_NODE_ID,
    },
  ];
  return draft;
}

describe('FlowchartSearchTopper and question search indexing', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('indexes question order, prompt, ID, helper, and binary labels accurately', () => {
    const draft = buildSearchableDraft();
    const indexed = indexFlowchartQuestions(draft);
    expect(indexed).toHaveLength(3);

    expect(filterFlowchartSearchResults(indexed, '#2').map((item) => item.id)).toEqual(['q2']);
    expect(filterFlowchartSearchResults(indexed, 'obat').map((item) => item.id)).toEqual(['q2']);
    expect(filterFlowchartSearchResults(indexed, 'q3').map((item) => item.id)).toEqual(['q3']);
    expect(filterFlowchartSearchResults(indexed, 'Belum').map((item) => item.id)).toEqual(['q2']);
    expect(filterFlowchartSearchResults(indexed, 'tidak ditemukan')).toEqual([]);
  });

  it('opens top-down Search Topper from navbar button or Ctrl+F, highlights matches, and selects target on click', async () => {
    const user = userEvent.setup();
    const draft = buildSearchableDraft();

    const { baseElement } = render(
      <AppHotkeysProvider platform="windows">
        <InterviewFlowchartDialog
          open
          onOpenChange={vi.fn()}
          interviewId="int_search_topper"
          draft={draft}
          onApplyDraft={vi.fn()}
        />
      </AppHotkeysProvider>,
    );

    const searchBtn = await screen.findByRole('button', {
      name: 'Cari pertanyaan di flowchart',
    });
    await user.click(searchBtn);

    const topperRegion = await screen.findByRole('region', { name: 'Cari Pertanyaan Diagram' });
    expect(topperRegion).toHaveAttribute('data-direction', 'top');
    expect(topperRegion).toHaveAttribute('data-anchor', 'top-center');
    expect(within(topperRegion).queryByText(/Ketik teks, nomor urutan/i)).not.toBeInTheDocument();

    const footer = topperRegion.querySelector('[data-slot="flowchart-search-footer"]') as HTMLElement;
    expect(footer).not.toBeNull();
    expect(within(footer).getByText('3 pertanyaan terindeks')).toBeInTheDocument();

    const searchInput = within(topperRegion).getByLabelText('Cari item pertanyaan di flowchart');
    await user.type(searchInput, 'obat');
    expect(within(footer).getByText('Menampilkan 1 dari 3 pertanyaan')).toBeInTheDocument();

    const q1Card = baseElement.querySelector('[data-testid="flowchart-node-q1"]') as HTMLElement;
    const q2Card = baseElement.querySelector('[data-testid="flowchart-node-q2"]') as HTMLElement;
    expect(q2Card).toHaveAttribute('data-highlight-width');
    expect(q1Card).not.toHaveAttribute('data-highlight-width');

    const resultOption = within(topperRegion).getByRole('option', {
      name: /Apakah Anda menerima resep obat dengan jelas/i,
    });
    await user.click(resultOption);

    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Cari Pertanyaan Diagram' })).not.toBeInTheDocument();
    });

    const q2Wrapper = baseElement.querySelector('.react-flow__node[data-id="q2"]') as HTMLElement;
    expect(q2Wrapper.className).toContain('selected');

    // Re-open with Mod+F hotkey and dismiss cleanly via outside pointerdown
    act(() => {
      fireEvent.keyDown(document, { key: 'f', code: 'KeyF', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'f', code: 'KeyF', ctrlKey: true });
    });
    expect(
      await screen.findByRole('region', { name: 'Cari Pertanyaan Diagram' }),
    ).toBeInTheDocument();

    act(() => {
      fireEvent.pointerDown(baseElement.querySelector('.react-flow__pane') ?? document.body);
    });
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Cari Pertanyaan Diagram' })).not.toBeInTheDocument();
    });

    // Re-open again and dismiss cleanly via Escape
    act(() => {
      fireEvent.keyDown(document, { key: 'f', code: 'KeyF', ctrlKey: true });
      fireEvent.keyUp(document, { key: 'f', code: 'KeyF', ctrlKey: true });
    });
    expect(
      await screen.findByRole('region', { name: 'Cari Pertanyaan Diagram' }),
    ).toBeInTheDocument();

    act(() => {
      fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
      fireEvent.keyUp(document, { key: 'Escape', code: 'Escape' });
    });
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Cari Pertanyaan Diagram' })).not.toBeInTheDocument();
    });
  }, 30_000);
});
