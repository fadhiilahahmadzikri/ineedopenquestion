import {
  acquireWebglContext,
  disposeWebglProgram,
  isWebglContextLost,
} from '@/shared/lib/utils';
import { createCometShaderBundle, type CometShaderBundle } from './comet-webgl-programs';
import type { CometFrameRenderParams, CometViewportBounds } from './types';

const QUAD_STRIP_VERTICES = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

const CONTEXT_ATTRS: WebGLContextAttributes = {
  alpha: true,
  antialias: true,
  depth: false,
  stencil: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: 'default',
};

/**
 * 5-pass premultiplied-alpha WebGL renderer for the Comet Intent Transition.
 * Reuses shared WebGL context probing and shader bundle helpers and keeps
 * typed-array vertex buffers pre-allocated across transitions.
 */
export class CometWebglRenderer {
  private readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private bundle: CometShaderBundle | null = null;
  private quadBuf: WebGLBuffer | null = null;
  private ribbonBuf: WebGLBuffer | null = null;
  private particleBuf: WebGLBuffer | null = null;

  private bounds: CometViewportBounds = {
    width: 1,
    height: 1,
    unit: 1,
    halfW: 0.28,
    halfH: 0.5,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  getBounds(): CometViewportBounds {
    return this.bounds;
  }

  isReady(): boolean {
    return Boolean(this.gl && !isWebglContextLost(this.gl) && this.bundle);
  }

  isContextLost(): boolean {
    return isWebglContextLost(this.gl);
  }

  init(ribbonBufferByteLength: number, particleBufferByteLength: number): boolean {
    this.dispose();

    const gl = acquireWebglContext(this.canvas, ['webgl2', 'webgl'], CONTEXT_ATTRS);
    if (!gl) return false;

    const bundle = createCometShaderBundle(gl);
    if (!bundle) return false;

    const quadBuf = gl.createBuffer();
    const ribbonBuf = gl.createBuffer();
    const particleBuf = gl.createBuffer();
    if (!quadBuf || !ribbonBuf || !particleBuf) {
      if (quadBuf) gl.deleteBuffer(quadBuf);
      if (ribbonBuf) gl.deleteBuffer(ribbonBuf);
      if (particleBuf) gl.deleteBuffer(particleBuf);
      for (const prog of bundle.programs) {
        disposeWebglProgram(prog);
      }
      return false;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD_STRIP_VERTICES, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuf);
    gl.bufferData(gl.ARRAY_BUFFER, ribbonBufferByteLength, gl.DYNAMIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, particleBuf);
    gl.bufferData(gl.ARRAY_BUFFER, particleBufferByteLength, gl.DYNAMIC_DRAW);

    this.gl = gl;
    this.bundle = bundle;
    this.quadBuf = quadBuf;
    this.ribbonBuf = ribbonBuf;
    this.particleBuf = particleBuf;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    return true;
  }

  resize(logicalWidth: number, logicalHeight: number, dpr: number): void {
    const gl = this.gl;
    if (!gl || isWebglContextLost(gl)) return;

    const width = Math.max(1, Math.round(logicalWidth * dpr));
    const height = Math.max(1, Math.round(logicalHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    const unit = Math.min(height, width / 0.54);
    const halfW = (0.5 * width) / unit;
    const halfH = (0.5 * height) / unit;
    this.bounds = { width, height, unit, halfW, halfH };
    gl.viewport(0, 0, width, height);
  }

  clear(): void {
    const gl = this.gl;
    if (!gl || isWebglContextLost(gl)) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  render(
    frame: CometFrameRenderParams,
    ribbonData: Float32Array,
    ribbonCount: number,
    particleData: Float32Array,
  ): void {
    const gl = this.gl;
    const bundle = this.bundle;
    if (!gl || !bundle || !this.quadBuf || isWebglContextLost(gl)) return;

    const { width, height, unit, halfW, halfH } = this.bounds;
    const { palette: pal } = frame;

    gl.clear(gl.COLOR_BUFFER_BIT);

    if (frame.splashEnvelope > 0.002) {
      const l = bundle.backdropLocs;
      gl.useProgram(bundle.backdropProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.enableVertexAttribArray(l.a_pos);
      gl.vertexAttribPointer(l.a_pos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(l.u_resolution, width, height);
      gl.uniform1f(l.u_unit, unit);
      gl.uniform2f(l.u_halfBounds, halfW, halfH);
      gl.uniform1f(l.u_time, frame.time);
      gl.uniform1f(l.u_progress, frame.progress);
      gl.uniform1f(l.u_envelope, frame.splashEnvelope);
      gl.uniform1f(l.u_cloudPart, frame.cloudPart);
      gl.uniform1f(l.u_cloudScroll, frame.cloudScroll);
      gl.uniform1f(l.u_boost, frame.boost);
      gl.uniform1f(l.u_shock, frame.shockProgress);
      gl.uniform2f(l.u_cometPos, frame.posX, frame.posY);
      gl.uniform3f(l.u_pSkyDeep, pal.skyDeep[0], pal.skyDeep[1], pal.skyDeep[2]);
      gl.uniform3f(l.u_pSkyMid, pal.skyMid[0], pal.skyMid[1], pal.skyMid[2]);
      gl.uniform3f(l.u_pAccent1, pal.accent1[0], pal.accent1[1], pal.accent1[2]);
      gl.uniform3f(l.u_pAccent2, pal.accent2[0], pal.accent2[1], pal.accent2[2]);
      gl.uniform3f(l.u_pAccent3, pal.accent3[0], pal.accent3[1], pal.accent3[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    if (frame.tailFade > 0.002 && this.ribbonBuf) {
      const l = bundle.ribbonLocs;
      gl.useProgram(bundle.ribbonProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbonBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbonData);

      const stride = 20;
      gl.enableVertexAttribArray(l.a_pos);
      gl.vertexAttribPointer(l.a_pos, 2, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(l.a_uv);
      gl.vertexAttribPointer(l.a_uv, 2, gl.FLOAT, false, stride, 8);
      gl.enableVertexAttribArray(l.a_stripeHalfW);
      gl.vertexAttribPointer(l.a_stripeHalfW, 1, gl.FLOAT, false, stride, 16);

      gl.uniform2f(l.u_resolution, width, height);
      gl.uniform1f(l.u_unit, unit);
      gl.uniform1f(l.u_time, frame.time);
      gl.uniform1f(l.u_boost, frame.boost);
      gl.uniform1f(l.u_tailFade, frame.tailFade);
      gl.uniform1f(l.u_whiteMerge, frame.whiteMerge);
      gl.uniform3f(l.u_pAccent1, pal.accent1[0], pal.accent1[1], pal.accent1[2]);
      gl.uniform3f(l.u_pAccent2, pal.accent2[0], pal.accent2[1], pal.accent2[2]);
      gl.uniform3f(l.u_pAccent3, pal.accent3[0], pal.accent3[1], pal.accent3[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, ribbonCount * 2);

      gl.disableVertexAttribArray(l.a_uv);
      gl.disableVertexAttribArray(l.a_stripeHalfW);
    }

    if (
      frame.activeParticleCount > 0 &&
      (frame.splashEnvelope > 0.002 || frame.bottomSparkleEnv > 0.002) &&
      this.particleBuf
    ) {
      const l = bundle.particleLocs;
      gl.useProgram(bundle.particleProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuf);
      gl.bufferSubData(
        gl.ARRAY_BUFFER,
        0,
        particleData.subarray(0, frame.activeParticleCount * 8),
      );

      const stride = 32;
      gl.enableVertexAttribArray(l.a_pos);
      gl.vertexAttribPointer(l.a_pos, 2, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(l.a_size);
      gl.vertexAttribPointer(l.a_size, 1, gl.FLOAT, false, stride, 8);
      gl.enableVertexAttribArray(l.a_alpha);
      gl.vertexAttribPointer(l.a_alpha, 1, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(l.a_kind);
      gl.vertexAttribPointer(l.a_kind, 1, gl.FLOAT, false, stride, 16);
      gl.enableVertexAttribArray(l.a_color);
      gl.vertexAttribPointer(l.a_color, 3, gl.FLOAT, false, stride, 20);

      gl.uniform2f(l.u_resolution, width, height);
      gl.uniform1f(l.u_unit, unit);
      gl.drawArrays(gl.POINTS, 0, frame.activeParticleCount);

      gl.disableVertexAttribArray(l.a_size);
      gl.disableVertexAttribArray(l.a_alpha);
      gl.disableVertexAttribArray(l.a_kind);
      gl.disableVertexAttribArray(l.a_color);
    }

    if (frame.mascotAlpha > 0.002 && frame.posY < halfH + 0.65) {
      const l = bundle.mascotLocs;
      gl.useProgram(bundle.mascotProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.enableVertexAttribArray(l.a_quad);
      gl.vertexAttribPointer(l.a_quad, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(l.u_resolution, width, height);
      gl.uniform1f(l.u_unit, unit);
      gl.uniform2f(l.u_cometPos, frame.posX, frame.posY);
      gl.uniform1f(l.u_cometAngle, frame.angle);
      gl.uniform2f(l.u_stretch, frame.stretchX, frame.stretchY);
      gl.uniform1f(l.u_mascotSize, 0.17);
      gl.uniform1f(l.u_time, frame.time);
      gl.uniform1f(l.u_blink, frame.blinkCurve);
      gl.uniform1f(l.u_boost, frame.boost);
      gl.uniform2f(l.u_look, frame.lookX, frame.lookY);
      gl.uniform1f(l.u_alpha, frame.mascotAlpha);
      gl.uniform3f(l.u_pAccent1, pal.accent1[0], pal.accent1[1], pal.accent1[2]);
      gl.uniform3f(l.u_pAccent3, pal.accent3[0], pal.accent3[1], pal.accent3[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    if (frame.whiteFog > 0.001 || (frame.cloudCover > 0.001 && frame.cloudFade > 0.001)) {
      const l = bundle.cloudCurtainLocs;
      gl.useProgram(bundle.cloudCurtainProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.enableVertexAttribArray(l.a_pos);
      gl.vertexAttribPointer(l.a_pos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(l.u_resolution, width, height);
      gl.uniform1f(l.u_unit, unit);
      gl.uniform2f(l.u_halfBounds, halfW, halfH);
      gl.uniform1f(l.u_time, frame.time);
      gl.uniform1f(l.u_whiteFog, frame.whiteFog);
      gl.uniform1f(l.u_cloudCover, frame.cloudCover);
      gl.uniform1f(l.u_cloudOpen, frame.cloudOpen);
      gl.uniform1f(l.u_cloudFade, frame.cloudFade);
      gl.uniform3f(l.u_pSkyMid, pal.skyMid[0], pal.skyMid[1], pal.skyMid[2]);
      gl.uniform3f(l.u_pAccent1, pal.accent1[0], pal.accent1[1], pal.accent1[2]);
      gl.uniform3f(l.u_pAccent2, pal.accent2[0], pal.accent2[1], pal.accent2[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  dispose(): void {
    const gl = this.gl;
    if (gl) {
      if (this.quadBuf) gl.deleteBuffer(this.quadBuf);
      if (this.ribbonBuf) gl.deleteBuffer(this.ribbonBuf);
      if (this.particleBuf) gl.deleteBuffer(this.particleBuf);
      if (this.bundle) {
        for (const prog of this.bundle.programs) {
          disposeWebglProgram(prog);
        }
      }
    }
    this.bundle = null;
    this.quadBuf = null;
    this.ribbonBuf = null;
    this.particleBuf = null;
    this.gl = null;
  }
}
