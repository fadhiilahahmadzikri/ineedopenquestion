import { StrictMode } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ambientAudioSource } from '@/shared/lib/voice';
import { FluidAmbientWave } from './fluid-ambient-wave';

function createMockWebglContext() {
  const deleteShader = vi.fn();
  const deleteProgram = vi.fn();
  const deleteBuffer = vi.fn();
  const deleteTexture = vi.fn();
  const drawArrays = vi.fn();
  const loseContext = vi.fn();

  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    FLOAT: 0x1406,
    TEXTURE0: 0x84c0,
    TEXTURE_2D: 0x0de1,
    UNPACK_ALIGNMENT: 0x0cf5,
    TEXTURE_MIN_FILTER: 0x2801,
    TEXTURE_MAG_FILTER: 0x2800,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    LINEAR: 0x2601,
    CLAMP_TO_EDGE: 0x812f,
    RGBA: 0x1908,
    UNSIGNED_BYTE: 0x1401,
    BLEND: 0x0be2,
    ONE: 1,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    COLOR_BUFFER_BIT: 0x4000,
    TRIANGLES: 0x0004,
    createShader: vi.fn(() => ({})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    deleteShader,
    createProgram: vi.fn(() => ({})),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => true),
    deleteProgram,
    useProgram: vi.fn(),
    createBuffer: vi.fn(() => ({})),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    deleteBuffer,
    getAttribLocation: vi.fn(() => 0),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    createTexture: vi.fn(() => ({})),
    activeTexture: vi.fn(),
    bindTexture: vi.fn(),
    pixelStorei: vi.fn(),
    texParameteri: vi.fn(),
    texImage2D: vi.fn(),
    texSubImage2D: vi.fn(),
    deleteTexture,
    getUniformLocation: vi.fn(() => ({})),
    uniform1i: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    enable: vi.fn(),
    blendFunc: vi.fn(),
    clearColor: vi.fn(),
    clear: vi.fn(),
    viewport: vi.fn(),
    drawArrays,
    getExtension: vi.fn((name: string) =>
      name === 'WEBGL_lose_context' ? { loseContext } : null,
    ),
  };

  return {
    gl: gl as unknown as WebGLRenderingContext,
    spies: { deleteShader, deleteProgram, deleteBuffer, deleteTexture, drawArrays, loseContext },
  };
}

describe('FluidAmbientWave', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reveals the animated CSS smoke fallback with reactive energy variables when WebGL is unavailable', () => {
    vi.useFakeTimers();
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(ambientAudioSource, 'sample').mockReturnValue({
      energy: 0.72,
      rawEnergy: 0.68,
      active: true,
      bands: new Float32Array(15).fill(0.7),
    });

    const { container } = render(<FluidAmbientWave mode="contained" curveMode="bowl" />);
    const canvas = container.querySelector('canvas');
    const fallback = container.querySelector<HTMLElement>('[data-slot="fluid-ambient-fallback"]');

    expect(getContextSpy).toHaveBeenCalledWith('webgl', expect.objectContaining({ alpha: true }));
    expect(canvas).toHaveClass('hidden');
    expect(fallback).not.toHaveClass('hidden');
    expect(fallback?.dataset.curveMode).toBe('bowl');
    expect(fallback?.querySelector('.fluid-css-crest')).toBeInTheDocument();
    expect(fallback?.querySelectorAll('.fluid-css-plume')).toHaveLength(3);

    fireEvent.mouseMove(container, { clientX: 100 });
    act(() => {
      vi.advanceTimersByTime(120);
    });

    const energyVar = Number.parseFloat(fallback?.style.getPropertyValue('--flame-energy') || '0');
    expect(energyVar).toBeGreaterThan(0);
    vi.useRealTimers();
  });

  it('survives React StrictMode double-invocation cleanly without poisoning the WebGL canvas', () => {
    const mockGl = createMockWebglContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((contextId: string) =>
      contextId === 'webgl' ? mockGl.gl : null,
    );

    const { container } = render(
      <StrictMode>
        <FluidAmbientWave mode="fixed" />
      </StrictMode>,
    );

    const canvas = container.querySelector('canvas');
    const fallback = container.querySelector('[data-slot="fluid-ambient-fallback"]');
    expect(canvas).not.toHaveClass('hidden');
    expect(fallback).toHaveClass('hidden');
    expect(mockGl.spies.loseContext).not.toHaveBeenCalled();
  });

  it('renders volumetric WebGL frames, handles context loss cleanly, and disposes GPU objects on unmount', () => {
    const mockGl = createMockWebglContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((contextId: string) =>
      contextId === 'webgl' ? mockGl.gl : null,
    );

    const { container, unmount } = render(<FluidAmbientWave mode="fixed" />);
    const canvas = container.querySelector('canvas');
    const fallback = container.querySelector('[data-slot="fluid-ambient-fallback"]');

    expect(canvas).not.toBeNull();
    expect(canvas).not.toHaveClass('hidden');
    expect(fallback).toHaveClass('hidden');
    expect(mockGl.spies.drawArrays).toHaveBeenCalledWith(mockGl.gl.TRIANGLES, 0, 6);

    act(() => {
      canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    expect(canvas).toHaveClass('hidden');
    expect(fallback).not.toHaveClass('hidden');

    unmount();
    expect(mockGl.spies.deleteShader).toHaveBeenCalledTimes(2);
    expect(mockGl.spies.deleteProgram).toHaveBeenCalledTimes(1);
    expect(mockGl.spies.deleteBuffer).toHaveBeenCalledTimes(1);
    expect(mockGl.spies.deleteTexture).toHaveBeenCalledTimes(1);
    expect(mockGl.spies.loseContext).not.toHaveBeenCalled();
  });

  it('recovers automatically on webglcontextrestored and remounts canvas on foreground visibility if still lost', () => {
    let contextLostFlag = false;
    const mockGl = createMockWebglContext();
    (
      mockGl.gl as WebGLRenderingContext & { isContextLost?: () => boolean }
    ).isContextLost = () => contextLostFlag;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((contextId: string) =>
      contextId === 'webgl' ? mockGl.gl : null,
    );

    const { container } = render(<FluidAmbientWave mode="fixed" />);
    const initialCanvas = container.querySelector('canvas');
    const fallback = container.querySelector('[data-slot="fluid-ambient-fallback"]');

    expect(initialCanvas).not.toHaveClass('hidden');
    expect(fallback).toHaveClass('hidden');
    const drawCountBeforeLoss = mockGl.spies.drawArrays.mock.calls.length;

    act(() => {
      contextLostFlag = true;
      initialCanvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    expect(initialCanvas).toHaveClass('hidden');
    expect(fallback).not.toHaveClass('hidden');

    act(() => {
      contextLostFlag = false;
      initialCanvas?.dispatchEvent(new Event('webglcontextrestored'));
    });
    expect(initialCanvas).not.toHaveClass('hidden');
    expect(fallback).toHaveClass('hidden');
    expect(mockGl.spies.drawArrays.mock.calls.length).toBeGreaterThan(drawCountBeforeLoss);

    // Simulate Chromium evicting context permanently until a fresh canvas DOM node is allocated
    act(() => {
      contextLostFlag = true;
      initialCanvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    expect(initialCanvas).toHaveClass('hidden');

    act(() => {
      contextLostFlag = false;
      // Keep getContext returning a lost context once for initialCanvas if probed directly
      const origIsLost = (
        mockGl.gl as WebGLRenderingContext & { isContextLost?: () => boolean }
      ).isContextLost;
      let calls = 0;
      (
        mockGl.gl as WebGLRenderingContext & { isContextLost?: () => boolean }
      ).isContextLost = () => {
        calls += 1;
        return calls === 1 ? true : false;
      };
      document.dispatchEvent(new Event('visibilitychange'));
      (
        mockGl.gl as WebGLRenderingContext & { isContextLost?: () => boolean }
      ).isContextLost = origIsLost;
    });

    const remountedCanvas = container.querySelector('canvas');
    expect(remountedCanvas).not.toBeNull();
    expect(remountedCanvas).not.toBe(initialCanvas);
    expect(remountedCanvas).not.toHaveClass('hidden');
    expect(fallback).toHaveClass('hidden');
  });
});
