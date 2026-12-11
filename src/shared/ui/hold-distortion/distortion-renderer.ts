import type { HoldDistortionSnapshot } from '@/shared/lib/hooks';
import {
  HOLD_DISTORTION_FRAGMENT_SHADER_SRC,
  HOLD_DISTORTION_VERTEX_SHADER_SRC,
} from './distortion-shader';

interface WebglPipeline {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  buffer: WebGLBuffer;
  uniforms: {
    resolution: WebGLUniformLocation | null;
    origin: WebGLUniformLocation | null;
    progress: WebGLUniformLocation | null;
    wave: WebGLUniformLocation | null;
    state: WebGLUniformLocation | null;
    isDark: WebGLUniformLocation | null;
  };
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initWebglPipeline(canvas: HTMLCanvasElement): WebglPipeline | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    const attrs: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    };
    gl = (canvas.getContext('webgl2', attrs) ||
      canvas.getContext('webgl', attrs) ||
      canvas.getContext('experimental-webgl', attrs)) as WebGLRenderingContext | null;
  } catch {
    gl = null;
  }

  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, HOLD_DISTORTION_VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, HOLD_DISTORTION_FRAGMENT_SHADER_SRC);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );

  const posLoc = gl.getAttribLocation(program, 'a_pos');
  gl.useProgram(program);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  return {
    gl,
    program,
    buffer,
    uniforms: {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      origin: gl.getUniformLocation(program, 'u_origin'),
      progress: gl.getUniformLocation(program, 'u_progress'),
      wave: gl.getUniformLocation(program, 'u_wave'),
      state: gl.getUniformLocation(program, 'u_state'),
      isDark: gl.getUniformLocation(program, 'u_is_dark'),
    },
  };
}

function renderCanvas2DWave(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: HoldDistortionSnapshot,
  isDark: boolean,
): void {
  ctx.clearRect(0, 0, width, height);
  if (snapshot.state === 'idle' || width <= 0 || height <= 0) return;

  const ox = snapshot.originX * width;
  const oy = snapshot.originY * height;
  const maxR = Math.max(
    Math.hypot(ox, oy),
    Math.hypot(width - ox, oy),
    Math.hypot(ox, height - oy),
    Math.hypot(width - ox, height - oy),
  );

  if (snapshot.state === 'holding') {
    const p = snapshot.progress;
    const focusR = Math.max(24, maxR * (0.28 - 0.16 * p));
    const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, focusR);
    const alphaCore = (isDark ? 0.24 : 0.16) * p;
    grad.addColorStop(
      0,
      isDark
        ? `rgba(190, 224, 255, ${alphaCore.toFixed(3)})`
        : `rgba(56, 102, 180, ${alphaCore.toFixed(3)})`,
    );
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const w = snapshot.waveProgress;
  const fade = Math.pow(1 - w, 1.45);
  const frontR = Math.max(12, maxR * 1.12 * w);
  const spread = Math.max(18, Math.min(54, maxR * 0.14));

  const ringGrad = ctx.createRadialGradient(
    ox,
    oy,
    Math.max(0, frontR - spread),
    ox,
    oy,
    frontR + spread,
  );
  const baseA = isDark ? 0.42 * fade : 0.26 * fade;
  const rimA = isDark ? 0.22 * fade : 0.14 * fade;
  ringGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  ringGrad.addColorStop(
    0.35,
    isDark
      ? `rgba(182, 212, 255, ${rimA.toFixed(3)})`
      : `rgba(88, 128, 210, ${rimA.toFixed(3)})`,
  );
  ringGrad.addColorStop(
    0.52,
    isDark
      ? `rgba(235, 245, 255, ${baseA.toFixed(3)})`
      : `rgba(52, 98, 178, ${baseA.toFixed(3)})`,
  );
  ringGrad.addColorStop(
    0.7,
    isDark
      ? `rgba(128, 222, 255, ${rimA.toFixed(3)})`
      : `rgba(74, 152, 216, ${rimA.toFixed(3)})`,
  );
  ringGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = ringGrad;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Dual-tier distortion surface engine: prefers WebGL chromatic wavefront shader and falls
 * back transparently to Canvas 2D radial gradient ripples when WebGL is unavailable or lost.
 */
export class HoldDistortionRenderer {
  private readonly canvas: HTMLCanvasElement;
  private webgl: WebglPipeline | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private contextLost = false;
  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.webgl = null;
    this.ctx2d = this.canvas.getContext('2d');
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.webgl = initWebglPipeline(canvas);
    if (!this.webgl) {
      this.ctx2d = canvas.getContext('2d');
    }
  }

  render(snapshot: HoldDistortionSnapshot, logicalW: number, logicalH: number, isDark: boolean): void {
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const pixelW = Math.max(1, Math.round(logicalW * dpr));
    const pixelH = Math.max(1, Math.round(logicalH * dpr));

    if (this.canvas.width !== pixelW || this.canvas.height !== pixelH) {
      this.canvas.width = pixelW;
      this.canvas.height = pixelH;
    }

    if (this.webgl && !this.contextLost) {
      const { gl, program, uniforms } = this.webgl;
      gl.viewport(0, 0, pixelW, pixelH);
      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      if (snapshot.state === 'idle') return;

      const stateCode = snapshot.state === 'holding' ? 1 : 2;
      gl.uniform2f(uniforms.resolution, pixelW, pixelH);
      gl.uniform2f(uniforms.origin, snapshot.originX, snapshot.originY);
      gl.uniform1f(uniforms.progress, snapshot.progress);
      gl.uniform1f(uniforms.wave, snapshot.waveProgress);
      gl.uniform1f(uniforms.state, stateCode);
      gl.uniform1f(uniforms.isDark, isDark ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return;
    }

    if (this.ctx2d) {
      this.ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderCanvas2DWave(this.ctx2d, logicalW, logicalH, snapshot, isDark);
    }
  }

  destroy(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    if (this.webgl) {
      const { gl, buffer, program } = this.webgl;
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      this.webgl = null;
    }
    this.ctx2d = null;
  }
}
