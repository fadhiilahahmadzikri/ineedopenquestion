import { useRef } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HOLD_WAVE_DURATION_MS,
  LONG_PRESS_DURATION_MS,
  LONG_PRESS_MOVE_THRESHOLD_PX,
  useLongPress,
} from '@/shared/lib/hooks';
import {
  HoldDistortionOverlay,
  HoldDistortionTableStage,
  useOptionalHoldDistortionStage,
} from './HoldDistortionOverlay';

function HoldBlockProbe({
  onLongPress,
  reducedMotionPolicy = 'ignore',
}: {
  onLongPress: () => void;
  reducedMotionPolicy?: 'ignore' | 'respect';
}) {
  const blockRef = useRef<HTMLDivElement | null>(null);
  const longPress = useLongPress({
    targetRef: blockRef,
    sourceId: 'block-1',
    onLongPress,
    reducedMotionPolicy,
  });

  return (
    <div
      ref={blockRef}
      data-testid="hold-block"
      className="hold-distortion-target relative"
    >
      <HoldDistortionOverlay subscribe={longPress.subscribeDistortion} />
      <button
        type="button"
        onPointerDown={longPress.onPointerDown}
        onPointerMove={longPress.onPointerMove}
        onPointerUp={longPress.onPointerUp}
        onPointerCancel={longPress.onPointerCancel}
      >
        Tahan Baris
      </button>
    </div>
  );
}

function HoldTableRowProbe({ onLongPress }: { onLongPress: () => void }) {
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const stageBridge = useOptionalHoldDistortionStage();
  const longPress = useLongPress({
    targetRef: rowRef,
    sourceId: 'row-1',
    stageBridge,
    onLongPress,
  });

  return (
    <tr
      ref={rowRef}
      data-testid="hold-tr"
      onPointerDown={longPress.onPointerDown}
      onPointerUp={longPress.onPointerUp}
      className="hold-distortion-target"
    >
      <td>Baris Tabel</td>
    </tr>
  );
}

describe('HoldDistortionOverlay & useLongPress distortion engine', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tracks pointer origin on pointerDown, fires wave trigger at LONG_PRESS_DURATION_MS, and settles back to idle', () => {
    const onLongPress = vi.fn();
    const { getByTestId, getByRole } = render(<HoldBlockProbe onLongPress={onLongPress} />);
    const block = getByTestId('hold-block');
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 200,
      bottom: 80,
      width: 200,
      height: 80,
      toJSON: () => ({}),
    });

    const triggerBtn = getByRole('button', { name: 'Tahan Baris' });
    fireEvent.pointerDown(triggerBtn, { pointerType: 'mouse', button: 0, clientX: 50, clientY: 20 });

    expect(block.dataset.holdState).toBe('holding');
    expect(block.style.getPropertyValue('--hold-origin-x')).toBe('25.00%');
    expect(block.style.getPropertyValue('--hold-origin-y')).toBe('25.00%');

    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });

    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(block.dataset.holdState).toBe('triggered');

    act(() => {
      vi.advanceTimersByTime(HOLD_WAVE_DURATION_MS + 60);
    });

    expect(block.dataset.holdState).toBeUndefined();
  });

  it('cancels hold distortion immediately when pointer moves beyond threshold', () => {
    const onLongPress = vi.fn();
    const { getByTestId, getByRole } = render(<HoldBlockProbe onLongPress={onLongPress} />);
    const block = getByTestId('hold-block');
    const triggerBtn = getByRole('button', { name: 'Tahan Baris' });

    fireEvent.pointerDown(triggerBtn, { pointerType: 'touch', clientX: 40, clientY: 40 });
    expect(block.dataset.holdState).toBe('holding');

    fireEvent.pointerMove(triggerBtn, {
      pointerType: 'touch',
      clientX: 40 + LONG_PRESS_MOVE_THRESHOLD_PX + 4,
      clientY: 40,
    });

    expect(block.dataset.holdState).toBeUndefined();

    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 50);
    });
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('publishes valid wave stage positioning for HTML table rows and degrades gracefully without WebGL', () => {
    const onLongPress = vi.fn();
    const { container, getByTestId } = render(
      <HoldDistortionTableStage>
        <table>
          <tbody>
            <HoldTableRowProbe onLongPress={onLongPress} />
          </tbody>
        </table>
      </HoldDistortionTableStage>,
    );

    const stage = container.querySelector('[data-slot="hold-distortion-stage"]') as HTMLElement;
    const row = getByTestId('hold-tr');
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
      x: 10,
      y: 20,
      left: 10,
      top: 20,
      right: 610,
      bottom: 220,
      width: 600,
      height: 200,
      toJSON: () => ({}),
    });
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({
      x: 10,
      y: 60,
      left: 10,
      top: 60,
      right: 610,
      bottom: 124,
      width: 600,
      height: 64,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(row, { pointerType: 'mouse', button: 0, clientX: 310, clientY: 92 });
    expect(row.dataset.holdState).toBe('holding');

    const canvas = stage.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(() => {
      canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    }).not.toThrow();

    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION_MS + 10);
    });
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(row.dataset.holdState).toBe('triggered');
  });
});
