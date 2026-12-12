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

  it('defers WebGL allocation while idle and hides lost WebGL canvas onto dedicated 2D fallback surface', () => {
    const mockGl = {
      VERTEX_SHADER: 0x8b31,
      FRAGMENT_SHADER: 0x8b30,
      COMPILE_STATUS: 0x8b81,
      LINK_STATUS: 0x8b82,
      ARRAY_BUFFER: 0x8892,
      STATIC_DRAW: 0x88e4,
      FLOAT: 0x1406,
      BLEND: 0x0be2,
      ONE: 1,
      ONE_MINUS_SRC_ALPHA: 0x0303,
      COLOR_BUFFER_BIT: 0x4000,
      TRIANGLES: 0x0004,
      createShader: vi.fn(() => ({})),
      shaderSource: vi.fn(),
      compileShader: vi.fn(),
      getShaderParameter: vi.fn(() => true),
      deleteShader: vi.fn(),
      createProgram: vi.fn(() => ({})),
      attachShader: vi.fn(),
      linkProgram: vi.fn(),
      getProgramParameter: vi.fn(() => true),
      deleteProgram: vi.fn(),
      createBuffer: vi.fn(() => ({})),
      deleteBuffer: vi.fn(),
      bindBuffer: vi.fn(),
      bufferData: vi.fn(),
      getAttribLocation: vi.fn(() => 0),
      useProgram: vi.fn(),
      enableVertexAttribArray: vi.fn(),
      vertexAttribPointer: vi.fn(),
      getUniformLocation: vi.fn(() => ({})),
      viewport: vi.fn(),
      enable: vi.fn(),
      blendFunc: vi.fn(),
      clearColor: vi.fn(),
      clear: vi.fn(),
      uniform2f: vi.fn(),
      uniform1f: vi.fn(),
      drawArrays: vi.fn(),
    };
    const mockCtx2d = {
      clearRect: vi.fn(),
      setTransform: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillRect: vi.fn(),
      fillStyle: '',
    };

    const webglGetContextCalls: Array<{ canvas: HTMLCanvasElement; kind: string }> = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
      kind: string,
    ) {
      webglGetContextCalls.push({ canvas: this, kind });
      if (kind === 'webgl2') return mockGl as unknown as WebGL2RenderingContext;
      if (kind === '2d') return mockCtx2d as unknown as CanvasRenderingContext2D;
      return null;
    } as typeof HTMLCanvasElement.prototype.getContext);

    const { container, getByRole } = render(<HoldBlockProbe onLongPress={vi.fn()} />);
    const canvases = container.querySelectorAll('canvas');
    expect(canvases).toHaveLength(2);
    const webglCanvas = canvases[0]!;
    const fallbackCanvas = canvases[1]!;

    // Idle mount allocates zero GPU/2D contexts
    expect(webglGetContextCalls).toHaveLength(0);
    expect(fallbackCanvas).toHaveClass('hidden');

    fireEvent.pointerDown(getByRole('button', { name: 'Tahan Baris' }), {
      pointerType: 'mouse',
      button: 0,
      clientX: 40,
      clientY: 20,
    });
    expect(webglGetContextCalls).toHaveLength(1);
    expect(webglGetContextCalls[0]?.kind).toBe('webgl2');
    expect(webglCanvas).not.toHaveClass('hidden');

    // Simulate Chromium evicting/losing WebGL context: dead WebGL canvas must hide immediately
    // and never ask for a 2d context on itself; only fallbackCanvas may bind '2d'.
    fireEvent(webglCanvas, new Event('webglcontextlost', { cancelable: true }));
    expect(webglCanvas).toHaveClass('hidden');
    expect(fallbackCanvas).not.toHaveClass('hidden');
    expect(webglGetContextCalls.some((c) => c.canvas === webglCanvas && c.kind === '2d')).toBe(false);
    expect(webglGetContextCalls.some((c) => c.canvas === fallbackCanvas && c.kind === '2d')).toBe(true);

    fireEvent(webglCanvas, new Event('webglcontextrestored'));
    expect(webglCanvas).not.toHaveClass('hidden');
    expect(fallbackCanvas).toHaveClass('hidden');
  });
});
