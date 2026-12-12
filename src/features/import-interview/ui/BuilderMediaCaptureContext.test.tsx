// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BuilderMediaCaptureProvider,
  useOptionalBuilderMediaCapture,
} from './BuilderMediaCaptureContext';

function createMockStream() {
  const stopSpy = vi.fn();
  const cloneStopSpy = vi.fn();
  const endedListeners: Array<() => void> = [];

  const clonedTrack = {
    kind: 'audio',
    readyState: 'live',
    stop: cloneStopSpy,
    addEventListener: vi.fn(),
  } as unknown as MediaStreamTrack;

  const rootAudioTrack = {
    kind: 'audio',
    readyState: 'live',
    stop: stopSpy,
    clone: vi.fn(() => clonedTrack),
    addEventListener: vi.fn((event: string, cb: () => void) => {
      if (event === 'ended') endedListeners.push(cb);
    }),
  } as unknown as MediaStreamTrack;

  const videoTrack = {
    kind: 'video',
    enabled: true,
    readyState: 'live',
    stop: vi.fn(),
  } as unknown as MediaStreamTrack;

  const stream = {
    getAudioTracks: () => [rootAudioTrack],
    getVideoTracks: () => [videoTrack],
    getTracks: () => [rootAudioTrack, videoTrack],
  } as unknown as MediaStream;

  return {
    stream,
    stopSpy,
    videoTrack,
    triggerEnded: () => {
      (rootAudioTrack as { readyState: string }).readyState = 'ended';
      for (const cb of endedListeners) cb();
    },
  };
}

function ProbeConsumer({ label }: { label: string }) {
  const ctx = useOptionalBuilderMediaCapture()!;
  return (
    <div>
      <span data-testid={`status-${label}`}>{ctx.statusByMode.tab}</span>
      <button type="button" onClick={() => void ctx.acquireTakeStream('tab')}>
        Take-{label}
      </button>
    </div>
  );
}

describe('BuilderMediaCaptureProvider session permission reuse', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requests getDisplayMedia only once across multiple questions in the same builder session', async () => {
    const mock = createMockStream();
    const getDisplayMediaMock = vi.fn().mockResolvedValue(mock.stream);

    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getDisplayMedia: getDisplayMediaMock },
      configurable: true,
    });
    vi.stubGlobal(
      'MediaStream',
      class MockMediaStream {
        tracks: MediaStreamTrack[];
        constructor(tracks: MediaStreamTrack[]) {
          this.tracks = tracks;
        }
        getTracks() {
          return this.tracks;
        }
      },
    );

    render(
      <BuilderMediaCaptureProvider>
        <ProbeConsumer label="q1" />
        <ProbeConsumer label="q2" />
      </BuilderMediaCaptureProvider>,
    );

    await act(async () => {
      screen.getByRole('button', { name: 'Take-q1' }).click();
    });

    expect(getDisplayMediaMock).toHaveBeenCalledTimes(1);
    expect(mock.videoTrack.enabled).toBe(false);
    expect(screen.getByTestId('status-q1').textContent).toBe('armed');
    expect(screen.getByTestId('status-q2').textContent).toBe('armed');

    await act(async () => {
      screen.getByRole('button', { name: 'Take-q2' }).click();
    });

    expect(getDisplayMediaMock).toHaveBeenCalledTimes(1);
    expect(mock.stopSpy).not.toHaveBeenCalled();

    act(() => {
      mock.triggerEnded();
    });
    expect(screen.getByTestId('status-q1').textContent).toBe('idle');
    vi.unstubAllGlobals();
  });
});
