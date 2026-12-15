import { describe, expect, it, vi } from 'vitest';
import { releaseWebglContext } from './webgl';

describe('webgl utilities', () => {
  it('invokes WEBGL_lose_context.loseContext() when context is still active', () => {
    const loseContext = vi.fn();
    const gl = {
      isContextLost: vi.fn(() => false),
      getExtension: vi.fn((name: string) =>
        name === 'WEBGL_lose_context' ? { loseContext } : null,
      ),
    } as unknown as WebGLRenderingContext;

    releaseWebglContext(gl);
    expect(gl.getExtension).toHaveBeenCalledWith('WEBGL_lose_context');
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('skips releasing when context is already lost or getExtension is unavailable', () => {
    const loseContext = vi.fn();
    const lostGl = {
      isContextLost: vi.fn(() => true),
      getExtension: vi.fn(() => ({ loseContext })),
    } as unknown as WebGLRenderingContext;

    releaseWebglContext(lostGl);
    expect(lostGl.getExtension).not.toHaveBeenCalled();
    expect(loseContext).not.toHaveBeenCalled();

    const minimalMock = {} as unknown as WebGLRenderingContext;
    expect(() => releaseWebglContext(minimalMock)).not.toThrow();
    expect(() => releaseWebglContext(null)).not.toThrow();
  });
});
