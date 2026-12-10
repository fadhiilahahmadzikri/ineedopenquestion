import type { FluidFrameUniforms } from './fluid-wave-physics';
import {
  FLUID_SOFT_SMOKE_CONFIG,
  SOFT_SMOKE_FRAGMENT_SHADER_SOURCE,
  VERTEX_SHADER_SOURCE,
} from './fluid-webgl-shaders';

interface WebglUniformLocations {
  resolution: WebGLUniformLocation | null;
  flowOffset: WebGLUniformLocation | null;
  wispOffset: WebGLUniformLocation | null;
  energy: WebGLUniformLocation | null;
  smokeIntensity: WebGLUniformLocation | null;
  curveMode: WebGLUniformLocation | null;
  waveTex: WebGLUniformLocation | null;
}

const CONTEXT_OPTIONS: WebGLContextAttributes = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
};

function acquireWebglContext(canvas: HTMLCanvasElement): WebGLRenderingContext | null {
  try {
    const primary = canvas.getContext('webgl', CONTEXT_OPTIONS);
    if (primary) return primary;
    const legacy = canvas.getContext('experimental-webgl', CONTEXT_OPTIONS);
    return legacy ? (legacy as WebGLRenderingContext) : null;
  } catch {
    return null;
  }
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

/**
 * Encapsulates WebGL 1.0/ES 1.00 shader program, fullscreen quad buffer,
 * and 64x1 RGBA linear spectrum texture for volumetric soft-smoke rendering.
 */
export class FluidWebglRenderer {
  private readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vertexShader: WebGLShader | null = null;
  private fragmentShader: WebGLShader | null = null;
  private positionBuffer: WebGLBuffer | null = null;
  private waveTexture: WebGLTexture | null = null;
  private uniforms: WebglUniformLocations | null = null;
  private viewportW = 1;
  private viewportH = 1;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  init(): boolean {
    if (this.disposed) return false;
    const gl = acquireWebglContext(this.canvas);
    if (!gl) return false;

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, SOFT_SMOKE_FRAGMENT_SHADER_SOURCE);
    if (!vertexShader || !fragmentShader) {
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
      return false;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return false;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return false;
    }

    gl.useProgram(program);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const positionLoc = gl.getAttribLocation(program, 'a_position');
    if (positionLoc >= 0) {
      gl.enableVertexAttribArray(positionLoc);
      gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);
    }

    const waveTexture = gl.createTexture();
    const initialTex = new Uint8Array(FLUID_SOFT_SMOKE_CONFIG.TEX_WIDTH * 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, waveTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      FLUID_SOFT_SMOKE_CONFIG.TEX_WIDTH,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      initialTex,
    );

    const uniforms: WebglUniformLocations = {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      flowOffset: gl.getUniformLocation(program, 'u_flowOffset'),
      wispOffset: gl.getUniformLocation(program, 'u_wispOffset'),
      energy: gl.getUniformLocation(program, 'u_energy'),
      smokeIntensity: gl.getUniformLocation(program, 'u_smokeIntensity'),
      curveMode: gl.getUniformLocation(program, 'u_curveMode'),
      waveTex: gl.getUniformLocation(program, 'u_waveTex'),
    };
    gl.uniform1i(uniforms.waveTex, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    this.gl = gl;
    this.program = program;
    this.vertexShader = vertexShader;
    this.fragmentShader = fragmentShader;
    this.positionBuffer = positionBuffer;
    this.waveTexture = waveTexture;
    this.uniforms = uniforms;
    return true;
  }

  resize(logicalWidth: number, logicalHeight: number, devicePixelRatio = 1): void {
    if (!this.gl || this.disposed) return;
    if (logicalWidth <= 0 || logicalHeight <= 0) return;

    const dpr = Math.min(Math.max(1, devicePixelRatio), FLUID_SOFT_SMOKE_CONFIG.MAX_DPR);
    const nextW = Math.max(1, Math.round(logicalWidth * dpr));
    const nextH = Math.max(1, Math.round(logicalHeight * dpr));
    this.viewportW = nextW;
    this.viewportH = nextH;

    if (this.canvas.width !== nextW || this.canvas.height !== nextH) {
      this.canvas.width = nextW;
      this.canvas.height = nextH;
    }
    this.gl.viewport(0, 0, nextW, nextH);
  }

  render(frameUniforms: FluidFrameUniforms): void {
    const gl = this.gl;
    const uniforms = this.uniforms;
    if (!gl || !uniforms || this.disposed) return;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.waveTexture);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      FLUID_SOFT_SMOKE_CONFIG.TEX_WIDTH,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      frameUniforms.texData,
    );

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.resolution, this.viewportW, this.viewportH);
    gl.uniform1f(uniforms.flowOffset, frameUniforms.flowOffset);
    gl.uniform1f(uniforms.wispOffset, frameUniforms.wispOffset);
    gl.uniform1f(uniforms.energy, frameUniforms.energy);
    gl.uniform1f(uniforms.smokeIntensity, frameUniforms.smokeIntensity);
    gl.uniform1f(uniforms.curveMode, frameUniforms.curveModeBlend);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    if (!gl) return;
    if (this.waveTexture) gl.deleteTexture(this.waveTexture);
    if (this.positionBuffer) gl.deleteBuffer(this.positionBuffer);
    if (this.program) gl.deleteProgram(this.program);
    if (this.vertexShader) gl.deleteShader(this.vertexShader);
    if (this.fragmentShader) gl.deleteShader(this.fragmentShader);
    this.waveTexture = null;
    this.positionBuffer = null;
    this.program = null;
    this.vertexShader = null;
    this.fragmentShader = null;
    this.uniforms = null;
    this.gl = null;
  }
}
