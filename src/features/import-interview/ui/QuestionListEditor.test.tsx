import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { END_NODE_ID, type BuilderQuestion } from '../model/builder';
import { QuestionListEditor } from './QuestionListEditor';

const SAMPLE_QUESTIONS: BuilderQuestion[] = [
  {
    id: 'p1',
    type: 'open',
    prompt: 'Bagaimana pengalaman Anda saat mendaftar?',
    helper: '',
    promptAudioUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
    optional: false,
    maxAnswerSeconds: 90,
    next: 'p2',
  },
  {
    id: 'p2',
    type: 'binary',
    prompt: 'Apakah petugas klinik ramah membantu?',
    helper: '',
    promptAudioUrl: '',
    positiveLabel: 'Ya',
    positiveNext: 'p3',
    negativeLabel: 'Tidak',
    negativeNext: END_NODE_ID,
  },
  {
    id: 'p3',
    type: 'open',
    prompt: 'Saran perbaikan website klinik?',
    helper: '',
    promptAudioUrl: '',
    optional: true,
    maxAnswerSeconds: 60,
    next: END_NODE_ID,
  },
];

describe('QuestionListEditor', () => {
  it('filters questions, opens edit dialog modal without layout shift, and appends typed question', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TooltipProvider>
        <QuestionListEditor
          questions={SAMPLE_QUESTIONS}
          defaultMaxAnswerSeconds={90}
          onChange={onChange}
        />
      </TooltipProvider>,
    );

    expect(screen.getByText('Bagaimana pengalaman Anda saat mendaftar?')).toBeInTheDocument();
    expect(screen.getByText('Saran perbaikan website klinik?')).toBeInTheDocument();
    expect(screen.queryByText('p1')).not.toBeInTheDocument();
    expect(screen.queryByText('p3')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    expect(screen.queryByRole('searchbox', { name: 'Cari pertanyaan wawancara' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Filter tipe pertanyaan' }));
    await user.click(await screen.findByRole('radio', { name: 'Membutuhkan pilihan' }));
    await user.click(screen.getByRole('button', { name: 'Terapkan' }));

    expect(screen.queryByText('Bagaimana pengalaman Anda saat mendaftar?')).not.toBeInTheDocument();
    expect(screen.getByText('Apakah petugas klinik ramah membantu?')).toBeInTheDocument();
    expect(screen.queryByText('Saran perbaikan website klinik?')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Filter tipe pertanyaan (1 aktif)' }));
    await user.click(await screen.findByRole('radio', { name: 'Nonaktif saja' }));
    await user.click(screen.getByRole('button', { name: 'Terapkan' }));
    expect(screen.getByText('Tidak ada pertanyaan yang cocok dengan filter ini.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset Filter' }));

    expect(screen.getByText('Bagaimana pengalaman Anda saat mendaftar?')).toBeInTheDocument();
    expect(screen.getByText('Saran perbaikan website klinik?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Opsi pertanyaan 3' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Ubah pertanyaan' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Ubah Pertanyaan')).toBeInTheDocument();
    expect(screen.getByText('p3')).toBeInTheDocument();
    expect(dialog.querySelector('[data-slot="dialog-footer"]')).not.toHaveClass('-mx-4');
    expect(screen.getByLabelText('Teks Pertanyaan')).toHaveValue('Saran perbaikan website klinik?');

    await user.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Membutuhkan Suara' }));
    expect(onChange).toHaveBeenCalledTimes(1);

    const dragBtn = screen.getByRole('button', { name: 'Geser urutan pertanyaan 1' });
    expect(dragBtn).toHaveClass('touch-none', 'max-md:size-11');

    const treeSpines = document.querySelectorAll('[data-slot="milestone-tree-item"] span[class*="-top-px"], [data-slot="milestone-tree-item"] span[class*="-bottom-px"]');
    expect(treeSpines.length).toBeGreaterThanOrEqual(4);
  });

  it('keeps toolbar focused on Select All with single-line subtitle and respects external bulkRunning lock', () => {
    const onChange = vi.fn();

    render(
      <TooltipProvider>
        <QuestionListEditor
          questions={SAMPLE_QUESTIONS}
          defaultMaxAnswerSeconds={90}
          bulkRunning
          bulkStatusById={{ p1: 'processing' }}
          onChange={onChange}
        />
      </TooltipProvider>,
    );

    expect(
      screen.getByText('Ketuk baris untuk ubah, tahan untuk pilih massal, atau seret urutan.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Buat (Ulang )?SRT/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pilih Semua' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Geser urutan pertanyaan 1' })).toBeDisabled();
  });

  it('toggles individual question via MoreVert menu and enters trailing checkbox mode on long-press for bulk disable', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <TooltipProvider>
        <QuestionListEditor
          questions={SAMPLE_QUESTIONS}
          defaultMaxAnswerSeconds={90}
          onChange={onChange}
        />
      </TooltipProvider>,
    );

    try {
      await user.click(screen.getByRole('button', { name: 'Opsi pertanyaan 1' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Nonaktifkan pertanyaan' }));
      expect(onChange).toHaveBeenCalledWith(
        expect.arrayContaining([expect.objectContaining({ id: 'p1', disabled: true })]),
      );

      const row2Btn = screen.getByRole('button', {
        name: /Ubah pertanyaan 2: Apakah petugas klinik ramah membantu/i,
      });
      fireEvent.pointerDown(row2Btn, { clientX: 20, clientY: 20, pointerType: 'touch', button: 0 });
      act(() => {
        vi.advanceTimersByTime(450);
      });
      fireEvent.pointerUp(row2Btn);
      fireEvent.click(row2Btn);

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      const checkboxes = screen.getAllByRole('checkbox', { name: /Pilih pertanyaan/i });
      expect(checkboxes).toHaveLength(3);
      expect(checkboxes[1]).toBeChecked();

      const editorRoot = checkboxes[0]!.closest('[data-slot="grouped-section"]')!;
      expect(editorRoot.querySelectorAll('[data-slot="hold-distortion-stage"]')).toHaveLength(1);
      expect(editorRoot.querySelectorAll('[data-slot="hold-distortion-overlay"]')).toHaveLength(0);

      fireEvent.click(screen.getByRole('button', { name: 'Ubah ke Nonaktif' }));
      expect(onChange).toHaveBeenLastCalledWith(
        expect.arrayContaining([expect.objectContaining({ id: 'p2', disabled: true })]),
      );

      act(() => {
        vi.runOnlyPendingTimers();
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders ambient warm amber-gold corner shader and accessible cue only on session-edited question rows', () => {
    const { container } = render(
      <TooltipProvider>
        <QuestionListEditor
          questions={SAMPLE_QUESTIONS}
          defaultMaxAnswerSeconds={90}
          sessionEditedIds={new Set(['p2'])}
          onChange={vi.fn()}
        />
      </TooltipProvider>,
    );

    const rows = Array.from(container.querySelectorAll('[data-search-target^="builder-question-"]'));
    expect(rows).toHaveLength(3);
    expect(rows[0]).not.toHaveAttribute('data-session-edited', 'true');
    expect(rows[1]).toHaveAttribute('data-session-edited', 'true');
    expect(rows[2]).not.toHaveAttribute('data-session-edited', 'true');

    const shaders = container.querySelectorAll('[data-slot="session-edited-shader"]');
    expect(shaders).toHaveLength(1);
    expect(rows[1]?.querySelector('[data-slot="session-edited-shader"]')).not.toBeNull();
    expect(screen.getAllByText('Diubah pada sesi ini')).toHaveLength(1);
  });

  it('copies complete question record context JSON via Salin konteks menu action', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    const originalClipboard = Object.getOwnPropertyDescriptor(window.navigator, 'clipboard');
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    try {
      const richQuestions: BuilderQuestion[] = [
        {
          ...SAMPLE_QUESTIONS[0]!,
          promptAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nTranskrip audio pertanyaan satu.',
          promptAudioCacheKey: 'cache_p1_key',
          nodeColor: '#38bdf8',
        },
        SAMPLE_QUESTIONS[1]!,
        SAMPLE_QUESTIONS[2]!,
      ];

      render(
        <TooltipProvider>
          <QuestionListEditor
            interviewId="int_ctx_copy"
            draftContext={{
              slug: 'survei-pasien',
              title: 'Survei Layanan Pasien',
              locale: 'id-ID',
              startId: 'p1',
              flowchartPositions: { p1: { x: 120, y: 240 } },
            }}
            questions={richQuestions}
            defaultMaxAnswerSeconds={90}
            onChange={vi.fn()}
          />
        </TooltipProvider>,
      );

      await user.click(screen.getByRole('button', { name: 'Opsi pertanyaan 1' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Salin konteks' }));

      expect(writeText).toHaveBeenCalledTimes(1);
      const copied = JSON.parse(String(writeText.mock.calls[0]?.[0])) as {
        interview: { id: string; slug: string; title: string };
        positionInList: { orderNumber: number; isStartQuestion: boolean };
        question: { id: string; promptAudioCacheKey: string; nodeColor: string };
        routing: { incomingFrom: Array<{ sourceId: string }>; outgoing: { nextTargetId: string } };
        audio: { transcriptPlainText: string };
        flowchart: { position: { x: number; y: number } };
      };
      expect(copied.interview).toMatchObject({
        id: 'int_ctx_copy',
        slug: 'survei-pasien',
        title: 'Survei Layanan Pasien',
      });
      expect(copied.positionInList).toMatchObject({ orderNumber: 1, isStartQuestion: true });
      expect(copied.question).toMatchObject({
        id: 'p1',
        promptAudioCacheKey: 'cache_p1_key',
        nodeColor: '#38bdf8',
      });
      expect(copied.routing.incomingFrom[0]?.sourceId).toBe('MULAI');
      expect(copied.routing.outgoing.nextTargetId).toBe('p2');
      expect(copied.audio.transcriptPlainText).toBe('Transkrip audio pertanyaan satu.');
      expect(copied.flowchart.position).toEqual({ x: 120, y: 240 });
    } finally {
      if (originalClipboard) {
        Object.defineProperty(window.navigator, 'clipboard', originalClipboard);
      } else {
        Reflect.deleteProperty(window.navigator, 'clipboard');
      }
    }
  });
});
