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
});
