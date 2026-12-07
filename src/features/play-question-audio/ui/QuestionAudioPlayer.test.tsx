import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QuestionAudioPlayer } from './QuestionAudioPlayer';

describe('QuestionAudioPlayer', () => {
  it('auto-plays question audio on mount and triggers onReadyToAnswer once ended', async () => {
    const onReady = vi.fn();
    const playMock = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const pauseMock = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

    const { container } = render(
      <QuestionAudioPlayer
        src="/api/media/question-audio?slug=uji&questionId=p1"
        locale="id-ID"
        onReadyToAnswer={onReady}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });

    expect(playMock).toHaveBeenCalled();
    expect(screen.getByText('Mendengarkan suara pertanyaan...')).toBeInTheDocument();

    const audioEl = container.querySelector('audio')!;
    fireEvent.ended(audioEl);
    expect(onReady).toHaveBeenCalledTimes(1);

    playMock.mockRestore();
    pauseMock.mockRestore();
  });

  it('recovers without deadlock when browser blocks autoplay (NotAllowedError)', async () => {
    const user = userEvent.setup();
    const onReady = vi.fn();
    const playMock = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockRejectedValue(new DOMException('Blocked by autoplay policy', 'NotAllowedError'));
    const pauseMock = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

    render(
      <QuestionAudioPlayer
        src="/api/media/question-audio?slug=uji&questionId=p1"
        locale="id-ID"
        onReadyToAnswer={onReady}
      />,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });

    expect(screen.getByRole('button', { name: 'Putar Suara Pertanyaan' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Jawab Tanpa Audio' }));
    expect(onReady).toHaveBeenCalledTimes(1);

    playMock.mockRestore();
    pauseMock.mockRestore();
  });
});
