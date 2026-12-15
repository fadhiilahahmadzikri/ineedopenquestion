import { describe, expect, it, vi } from 'vitest';
import {
  acquireWebglContext,
  compileWebglProgram,
  disposeQuadWebglProgram,
  disposeWebglProgram,
  isWebglContextLost,
} from './webgl';

describe('webgl utilities', () => {
  it('skips already-lost WebGL contexts when probing candidates', () => {
    const lostGl = { isContextLost: vi.fn(() => true) } as unknown as WebGLRenderingContext;
    const healthyGl = { isContextLost: vi.fn(() => false) } as unknown as WebGLRenderingContext;
    const canvas = {
      getContext: vi.fn((kind: string) => (kind === 'webgl' ? lostGl : healthyGl)),
    } as unknown as HTMLCanvasElement;

    const acquired = acquireWebglContext(canvas, ['webgl', 'experimental-webgl'], { alpha: true });
    expect(isWebglContextLost(lostGl)).toBe(true);
    expect(isWebglContextLost(healthyGl)).toBe(false);
    expect(acquired).toBe(healthyGl);
  });

  it('deletes GL buffer, program, and retained shaders in disposeQuadWebglProgram without forcing loseContext', () => {
    const deleteBuffer = vi.fn();
    const deleteProgram = vi.fn();
    const deleteShader = vi.fn();
    const loseContext = vi.fn();

    disposeQuadWebglProgram({
      gl: {
        deleteBuffer,
        deleteProgram,
        deleteShader,
        getExtension: vi.fn(() => ({ loseContext })),
      } as unknown as WebGLRenderingContext,
      program: {} as WebGLProgram,
      buffer: {} as WebGLBuffer,
      vertexShader: {} as WebGLShader,
      fragmentShader: {} as WebGLShader,
    });

    expect(deleteBuffer).toHaveBeenCalledTimes(1);
    expect(deleteProgram).toHaveBeenCalledTimes(1);
    expect(deleteShader).toHaveBeenCalledTimes(2);
    expect(loseContext).not.toHaveBeenCalled();
  });

  it('compiles and disposes standalone shader programs via compileWebglProgram', () => {
    const deleteProgram = vi.fn();
    const deleteShader = vi.fn();
    const gl = {
      VERTEX_SHADER: 0x8b31,
      FRAGMENT_SHADER: 0x8b30,
      COMPILE_STATUS: 0x8b81,
      LINK_STATUS: 0x8b82,
      createShader: vi.fn(() => ({}) as WebGLShader),
      shaderSource: vi.fn(),
      compileShader: vi.fn(),
      getShaderParameter: vi.fn(() => true),
      createProgram: vi.fn(() => ({}) as WebGLProgram),
      attachShader: vi.fn(),
      linkProgram: vi.fn(),
      getProgramParameter: vi.fn(() => true),
      deleteShader,
      deleteProgram,
    } as unknown as WebGLRenderingContext;

    const compiled = compileWebglProgram(gl, {
      vertexSource: 'void main() {}',
      fragmentSource: 'void main() {}',
      deleteShadersAfterLink: false,
    });

    expect(compiled).not.toBeNull();
    disposeWebglProgram(compiled!);
    expect(deleteProgram).toHaveBeenCalledTimes(1);
    expect(deleteShader).toHaveBeenCalledTimes(2);
  });
});
