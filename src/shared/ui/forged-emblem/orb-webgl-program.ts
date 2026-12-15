import {
  acquireWebglContext,
  createQuadWebglProgram,
  disposeQuadWebglProgram,
  releaseWebglContext,
} from '@/shared/lib/utils';
import { ORB_FRAGMENT_SHADER_SRC, ORB_VERTEX_SHADER_SRC } from './orb-shader';

export interface OrbWebglResources {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  posBuffer: WebGLBuffer;
  uniforms: {
    time: WebGLUniformLocation | null;
    resolution: WebGLUniformLocation | null;
    tilt: WebGLUniformLocation | null;
    mode: WebGLUniformLocation | null;
  };
}

export function initOrbWebgl(canvas: HTMLCanvasElement): OrbWebglResources | null {
  const attrs: WebGLContextAttributes = {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  };
  const gl = acquireWebglContext(canvas, ['webgl', 'experimental-webgl'], attrs);
  if (!gl) return null;

  const quad = createQuadWebglProgram(gl, {
    vertexSource: ORB_VERTEX_SHADER_SRC,
    fragmentSource: ORB_FRAGMENT_SHADER_SRC,
    positionAttribute: 'a_pos',
    deleteShadersAfterLink: true,
  });
  if (!quad) return null;

  return {
    gl,
    program: quad.program,
    posBuffer: quad.buffer,
    uniforms: {
      time: gl.getUniformLocation(quad.program, 'u_time'),
      resolution: gl.getUniformLocation(quad.program, 'u_resolution'),
      tilt: gl.getUniformLocation(quad.program, 'u_tilt'),
      mode: gl.getUniformLocation(quad.program, 'u_mode'),
    },
  };
}

export function drawOrbWebglFrame(
  res: OrbWebglResources,
  pixelSize: number,
  timeSec: number,
  tiltX: number,
  tiltY: number,
  isLoopMode: boolean,
): void {
  const { gl, program, uniforms } = res;
  gl.viewport(0, 0, pixelSize, pixelSize);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.uniform1f(uniforms.time, timeSec);
  gl.uniform1f(uniforms.resolution, pixelSize);
  gl.uniform2f(uniforms.tilt, tiltX, tiltY);
  gl.uniform1f(uniforms.mode, isLoopMode ? 1.0 : 0.0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

export function disposeOrbWebgl(res: OrbWebglResources): void {
  disposeQuadWebglProgram({
    gl: res.gl,
    program: res.program,
    buffer: res.posBuffer,
    vertexShader: null,
    fragmentShader: null,
  });
  releaseWebglContext(res.gl);
}
