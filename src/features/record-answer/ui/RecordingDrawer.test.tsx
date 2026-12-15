import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RecordingDrawer } from './RecordingDrawer';

describe('RecordingDrawer outside click dismissal', () => {
  const baseProps = {
    open: true,
    locale: 'id-ID',
    elapsedMs: 1200,
    bars: [0.2, 0.4],
    caption: '',
    silenceHint: false,
    degraded: false,
    onFinish: vi.fn(),
  };

  it('closes immediately when clicking outside in picking mode', async () => {
    const user = userEvent.setup();
    const onCancelConfirmed = vi.fn();

    render(
      <RecordingDrawer {...baseProps} mode="picking" onCancelConfirmed={onCancelConfirmed}>
        <div>Pilih Ya atau Tidak</div>
      </RecordingDrawer>,
    );

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    expect(onCancelConfirmed).toHaveBeenCalledTimes(1);
  });

  it('asks confirmation before discarding when clicking outside during active recording', async () => {
    const user = userEvent.setup();
    const onCancelConfirmed = vi.fn();

    render(
      <RecordingDrawer {...baseProps} mode="recording" onCancelConfirmed={onCancelConfirmed} />,
    );

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    expect(onCancelConfirmed).not.toHaveBeenCalled();
    expect(await screen.findByText('Batalkan rekaman ini?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lanjut merekam' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Buang rekaman' }));
    expect(onCancelConfirmed).toHaveBeenCalledTimes(1);
  });

  it('asks discard confirmation with review label when confirming an unsaved draft', async () => {
    const user = userEvent.setup();
    const onCancelConfirmed = vi.fn();

    render(
      <RecordingDrawer
        {...baseProps}
        mode="confirming"
        hasUnsavedDraft={true}
        onCancelConfirmed={onCancelConfirmed}
      >
        <div>Apakah jawaban kamu sudah benar?</div>
      </RecordingDrawer>,
    );

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    expect(onCancelConfirmed).not.toHaveBeenCalled();
    expect(await screen.findByText('Batalkan rekaman ini?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Periksa lagi' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Buang rekaman' }));
    await waitFor(() => {
      expect(onCancelConfirmed).toHaveBeenCalledTimes(1);
    });
  });

  it('closes immediately when reviewing a previously saved answer', async () => {
    const user = userEvent.setup();
    const onCancelConfirmed = vi.fn();

    render(
      <RecordingDrawer
        {...baseProps}
        mode="confirming"
        hasUnsavedDraft={false}
        onCancelConfirmed={onCancelConfirmed}
      >
        <div>Jawaban tersimpan sebelumnya</div>
      </RecordingDrawer>,
    );

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    expect(onCancelConfirmed).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Batalkan rekaman ini?')).not.toBeInTheDocument();
  });

  it('ignores outside clicks while server transcription is in progress', async () => {
    const user = userEvent.setup();
    const onCancelConfirmed = vi.fn();

    render(
      <RecordingDrawer {...baseProps} mode="transcribing" onCancelConfirmed={onCancelConfirmed}>
        <div>Mengolah transkrip...</div>
      </RecordingDrawer>,
    );

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    expect(onCancelConfirmed).not.toHaveBeenCalled();
  });

  it('hides LiveCaption by default during recording while showing active status and allows enabling via showLiveCaption', () => {
    const { rerender } = render(
      <RecordingDrawer
        {...baseProps}
        mode="recording"
        caption="Tomat segar"
        onCancelConfirmed={vi.fn()}
      />,
    );

    expect(screen.getByText('Merekam')).toBeInTheDocument();
    expect(screen.getByText('00:01')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sudahi Jawaban' })).toBeInTheDocument();
    expect(screen.queryByText('Tomat segar')).not.toBeInTheDocument();
    expect(screen.queryByText('Mendengarkan suara Anda...')).not.toBeInTheDocument();

    rerender(
      <RecordingDrawer
        {...baseProps}
        mode="recording"
        showLiveCaption={true}
        caption="Tomat segar"
        onCancelConfirmed={vi.fn()}
      />,
    );

    expect(screen.getByText('Tomat segar')).toBeInTheDocument();
  });

  it('renders flush spectrum shell, scoped progress labels, and checkmark slide choreography', () => {
    const { rerender } = render(
      <RecordingDrawer
        {...baseProps}
        elapsedMs={0}
        maxAnswerSeconds={234}
        mode="recording"
        onCancelConfirmed={vi.fn()}
      />,
    );

    const shell = document.querySelector('[data-slot="recording-stage-shell"]');
    const spectrumBox = document.querySelector('[data-slot="recording-spectrum-box"]');
    expect(shell).not.toBeNull();
    expect(spectrumBox).not.toBeNull();
    expect(shell?.className).not.toContain('px-');
    expect(screen.getByText('3,9 menit lagi')).toBeInTheDocument();

    rerender(
      <RecordingDrawer
        {...baseProps}
        elapsedMs={10_000}
        maxAnswerSeconds={45}
        mode="recording"
        onCancelConfirmed={vi.fn()}
      />,
    );
    expect(screen.getByText('35 detik lagi')).toBeInTheDocument();

    rerender(
      <RecordingDrawer
        {...baseProps}
        elapsedMs={45_000}
        maxAnswerSeconds={45}
        mode="completing_check"
        onCancelConfirmed={vi.fn()}
      />,
    );
    expect(document.querySelector('[data-slot="recording-progress-bar"]')).toHaveAttribute(
      'data-phase',
      'completing_check',
    );
    expect(document.querySelector('[data-slot="recording-check-indicator"]')?.className).toContain(
      'left-1/2',
    );

    rerender(
      <RecordingDrawer
        {...baseProps}
        elapsedMs={45_000}
        maxAnswerSeconds={45}
        mode="completing_message"
        onCancelConfirmed={vi.fn()}
      />,
    );
    expect(screen.getByText('Terima kasih sudah menjawab')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="recording-check-indicator"]')?.className).toContain(
      'left-[calc(100%-1.75rem)]',
    );
  });

  it('exposes quick-access Ulangi Pertanyaan inside utility drawer without dismissing drawer', async () => {
    const user = userEvent.setup();
    const onReplayQuestion = vi.fn();
    const onCancelConfirmed = vi.fn();

    render(
      <RecordingDrawer
        {...baseProps}
        mode="recording"
        hasPromptAudio
        onReplayQuestion={onReplayQuestion}
        onCancelConfirmed={onCancelConfirmed}
      />,
    );

    const replayButton = screen.getByRole('button', { name: 'Ulangi Pertanyaan' });
    await user.click(replayButton);

    expect(onReplayQuestion).toHaveBeenCalledTimes(1);
    expect(onCancelConfirmed).not.toHaveBeenCalled();
  });
});
