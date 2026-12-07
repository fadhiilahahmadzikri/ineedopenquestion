import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { StaggeredToastService } from './staggered-toaster';

describe('StaggeredToastService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('staggers simultaneous toasts by 280ms and deduplicates repeated IDs within cooldown', () => {
    const infoSpy = vi.spyOn(toast, 'info').mockReturnValue('id');
    const svc = new StaggeredToastService(280);

    svc.enqueue({ id: 'helper:p1', scope: 'question', message: 'Jawab dengan singkat.' });
    svc.enqueue({ id: 'helper:p1', scope: 'question', message: 'Jawab dengan singkat.' });
    svc.enqueue({ id: 'audio:p1', scope: 'question', message: 'Ketuk ikon speaker.' });

    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(infoSpy).toHaveBeenNthCalledWith(1, 'Jawab dengan singkat.', {
      id: 'helper:p1',
      duration: 5000,
    });

    vi.advanceTimersByTime(279);
    expect(infoSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    expect(infoSpy).toHaveBeenCalledTimes(2);
    expect(infoSpy).toHaveBeenNthCalledWith(2, 'Ketuk ikon speaker.', {
      id: 'audio:p1',
      duration: 5000,
    });
  });

  it('cancels queued timers and resets scope cooldown when dismissScope is called', () => {
    const infoSpy = vi.spyOn(toast, 'info').mockReturnValue('id');
    const dismissSpy = vi.spyOn(toast, 'dismiss').mockReturnValue('id');
    const svc = new StaggeredToastService(280);

    svc.enqueue({ id: 'first', scope: 'question', message: 'Pertama' });
    svc.enqueue({ id: 'second', scope: 'question', message: 'Kedua' });
    svc.dismissScope('question');

    vi.advanceTimersByTime(500);
    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(dismissSpy).toHaveBeenCalledWith('first');
    expect(dismissSpy).toHaveBeenCalledWith('second');

    svc.enqueue({ id: 'first', scope: 'question', message: 'Pertama lagi' });
    vi.advanceTimersByTime(280);
    expect(infoSpy).toHaveBeenCalledTimes(2);
  });
});
