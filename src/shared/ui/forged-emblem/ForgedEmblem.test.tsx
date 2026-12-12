import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ORB_FRAGMENT_SHADER_SRC } from './orb-shader';
import { ForgedEmblem, resolveEmblemPixelSize } from './index';

function createMock2dContext(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() };
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    clip: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    arc: vi.fn(),
    drawImage: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(16) })),
    putImageData: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
  } as unknown as CanvasRenderingContext2D;
}

function createMockWebglContext() {
  const deleteShader = vi.fn();
  const deleteProgram = vi.fn();
  const deleteBuffer = vi.fn();
  const drawArrays = vi.fn();
  const clearColor = vi.fn();

  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    FLOAT: 0x1406,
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
    getUniformLocation: vi.fn(() => ({})),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    clearColor,
    clear: vi.fn(),
    viewport: vi.fn(),
    drawArrays,
  };

  return {
    gl: gl as unknown as WebGLRenderingContext,
    spies: { deleteShader, deleteProgram, deleteBuffer, drawArrays, clearColor },
  };
}

describe('ForgedEmblem master component', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips POC object2 squircle shell from the orb fragment shader and outputs alpha outside the sphere', () => {
    expect(ORB_FRAGMENT_SHADER_SRC).not.toContain('sdSquircle');
    expect(ORB_FRAGMENT_SHADER_SRC).not.toContain('sqHalf');
    expect(ORB_FRAGMENT_SHADER_SRC).not.toContain('shellCol');
    expect(ORB_FRAGMENT_SHADER_SRC).toContain('vec4(mappedOrb * orbMask, orbMask)');
  });

  it('renders transparent Object 1 shelter + transparent WebGL Crystal Orb and switches cleanly to 2D fallback on context loss', () => {
    const mock2d = createMock2dContext();
    const mockGl = createMockWebglContext();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
      contextId: string,
    ) {
      if (contextId === 'webgl' && this.dataset.layer === 'orb-webgl') {
        return mockGl.gl;
      }
      if (contextId === '2d') {
        return mock2d;
      }
      return null;
    });

    const { container, unmount } = render(
      <ForgedEmblem object="orb" size="lg" mode="static" label="Emblem bola kristal" />,
    );

    const root = screen.getByRole('img', { name: 'Emblem bola kristal' });
    expect(root).toHaveAttribute('data-object', 'orb');
    expect(root).toHaveStyle({ width: '96px', height: '96px' });

    const shellCanvas = container.querySelector('[data-layer="forged-shelter"]') as HTMLCanvasElement;
    const orbWebgl = container.querySelector('[data-layer="orb-webgl"]') as HTMLCanvasElement;
    const object2d = container.querySelector('[data-layer="object-2d"]') as HTMLCanvasElement;

    expect(shellCanvas).toHaveClass('block');
    expect(orbWebgl).toHaveClass('block');
    expect(object2d).toHaveClass('hidden');
    expect(mockGl.spies.clearColor).toHaveBeenCalledWith(0, 0, 0, 0);
    expect(mockGl.spies.drawArrays).toHaveBeenCalledWith(mockGl.gl.TRIANGLES, 0, 6);

    act(() => {
      orbWebgl.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    expect(orbWebgl).toHaveClass('hidden');
    expect(object2d).toHaveClass('block');

    const drawsBeforeRestore = mockGl.spies.drawArrays.mock.calls.length;
    act(() => {
      orbWebgl.dispatchEvent(new Event('webglcontextrestored'));
    });
    expect(orbWebgl).toHaveClass('block');
    expect(object2d).toHaveClass('hidden');
    expect(mockGl.spies.drawArrays.mock.calls.length).toBeGreaterThan(drawsBeforeRestore);

    unmount();
    expect(mockGl.spies.deleteBuffer).toHaveBeenCalledTimes(1);
    expect(mockGl.spies.deleteProgram).toHaveBeenCalledTimes(1);
  });

  it('supports object="aperture" on the canonical Object 1 shelter and CSS fallback when canvas is absent', () => {
    const mock2d = createMock2dContext();
    const getCtxSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation((contextId: string) => (contextId === '2d' ? mock2d : null));

    const { container, rerender } = render(
      <ForgedEmblem object="aperture" size={64} mode="static" />,
    );

    const root = container.querySelector('[data-slot="forged-emblem"]') as HTMLElement;
    expect(root).toHaveAttribute('data-object', 'aperture');
    expect(root).toHaveStyle({ width: '64px', height: '64px' });
    expect(container.querySelector('[data-layer="orb-webgl"]')).toHaveClass('hidden');
    expect(container.querySelector('[data-layer="object-2d"]')).toHaveClass('block');
    expect(container.querySelector('[data-slot="forged-emblem-fallback"]')).toHaveClass('hidden');

    getCtxSpy.mockReturnValue(null);
    rerender(<ForgedEmblem object="orb" size="sm" mode="static" />);
    expect(resolveEmblemPixelSize('sm')).toBe(60);
    expect(container.querySelector('[data-slot="forged-emblem-fallback"]')).toHaveClass('flex');
  });

  it('keeps continuous loop frames active by default when prefers-reduced-motion matches and honors reducedMotionPolicy="stop"', () => {
    const mock2d = createMock2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((contextId: string) =>
      contextId === '2d' ? mock2d : null,
    );
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 101);
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;

    try {
      const { unmount } = render(<ForgedEmblem object="orb" size="md" mode="loop" />);
      expect(rafSpy).toHaveBeenCalled();
      unmount();

      rafSpy.mockClear();
      render(<ForgedEmblem object="orb" size="md" mode="loop" reducedMotionPolicy="stop" />);
      expect(rafSpy).not.toHaveBeenCalled();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});
