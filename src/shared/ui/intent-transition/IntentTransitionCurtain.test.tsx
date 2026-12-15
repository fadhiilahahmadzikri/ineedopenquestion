import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IntentTransitionCurtain,
  IntentTransitionProvider,
  cometPopWoodSfx,
  useOptionalIntentTransition,
  useSyncIntentTransitionEnabled,
} from './index';

function Harness({
  enabled,
  onSwap,
}: {
  enabled: boolean;
  onSwap: () => void;
}) {
  useSyncIntentTransitionEnabled(enabled);
  const ctx = useOptionalIntentTransition();
  return (
    <button
      type="button"
      onClick={() => ctx?.startTransition({ onMidpoint: onSwap })}
    >
      Trigger Next
    </button>
  );
}

describe('IntentTransitionCurtain & IntentTransitionProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('executes CSS fallback timing cleanly and fires onMidpoint and onComplete in headless WebGL-less environments', () => {
    const onMidpoint = vi.fn();
    const onComplete = vi.fn();
    const { container } = render(
      <IntentTransitionCurtain
        triggerKey={1}
        active
        durationMs={1000}
        onMidpoint={onMidpoint}
        onComplete={onComplete}
      />,
    );

    const fallback = container.querySelector('[data-slot="intent-transition-fallback"]');
    expect(fallback).toHaveAttribute('data-stage', 'covering');
    expect(onMidpoint).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onMidpoint).toHaveBeenCalledTimes(1);
    expect(fallback).toHaveAttribute('data-stage', 'revealing');

    act(() => {
      vi.advanceTimersByTime(520);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('bypasses curtain immediately when disabled and plays transition cleanly when enabled', () => {
    const onSwapDisabled = vi.fn();
    const { rerender } = render(
      <IntentTransitionProvider>
        <Harness enabled={false} onSwap={onSwapDisabled} />
      </IntentTransitionProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Next' }));
    expect(onSwapDisabled).toHaveBeenCalledTimes(1);

    const onSwapEnabled = vi.fn();
    rerender(
      <IntentTransitionProvider>
        <Harness enabled onSwap={onSwapEnabled} />
      </IntentTransitionProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Next' }));
    expect(onSwapEnabled).not.toHaveBeenCalled();

    const curtain = document.querySelector('[data-slot="intent-transition-curtain"]');
    expect(curtain).toHaveAttribute('data-active', 'true');

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onSwapEnabled).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(curtain).toHaveAttribute('data-active', 'false');
  });

  it('triggers Pop Wood cues when soundEnabled is true and stays silent when disabled', () => {
    const beginSpy = vi.spyOn(cometPopWoodSfx, 'beginTransition').mockImplementation(() => {});
    const cueSpy = vi.spyOn(cometPopWoodSfx, 'playCue').mockImplementation(() => {});

    const { rerender } = render(
      <IntentTransitionCurtain triggerKey={1} active durationMs={1000} soundEnabled={false} />,
    );
    expect(beginSpy).not.toHaveBeenCalled();
    expect(cueSpy).not.toHaveBeenCalled();

    rerender(<IntentTransitionCurtain triggerKey={2} active durationMs={1000} soundEnabled />);
    expect(beginSpy).toHaveBeenCalledTimes(1);
    expect(cueSpy).toHaveBeenCalledWith('launch');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(cueSpy).toHaveBeenCalledWith('reveal');

    beginSpy.mockRestore();
    cueSpy.mockRestore();
  });
});
