import {
  acquireWebglContext,
  createQuadWebglProgram,
  disposeQuadWebglProgram,
  isWebglContextLost,
  releaseWebglContext,
} from '@/shared/lib/utils';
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
  powerPreference: 'default',
  preserveDrawingBuffer: false,
};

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

  private clearHandles(): void {
    this.program = null;
    this.vertexShader = null;
    this.fragmentShader = null;
    this.positionBuffer = null;
    this.waveTexture = null;
    this.uniforms = null;
  }

  isContextLost(): boolean {
    return isWebglContextLost(this.gl);
  }

  init(): boolean {
    if (this.disposed) return false;
    this.clearHandles();

    const gl = acquireWebglContext(this.canvas, ['webgl', 'experimental-webgl'], CONTEXT_OPTIONS);
    if (!gl) return false;

    const quad = createQuadWebglProgram(gl, {
      vertexSource: VERTEX_SHADER_SOURCE,
      fragmentSource: SOFT_SMOKE_FRAGMENT_SHADER_SOURCE,
      positionAttribute: 'a_position',
      deleteShadersAfterLink: false,
    });
    if (!quad) return false;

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
      resolution: gl.getUniformLocation(quad.program, 'u_resolution'),
      flowOffset: gl.getUniformLocation(quad.program, 'u_flowOffset'),
      wispOffset: gl.getUniformLocation(quad.program, 'u_wispOffset'),
      energy: gl.getUniformLocation(quad.program, 'u_energy'),
      smokeIntensity: gl.getUniformLocation(quad.program, 'u_smokeIntensity'),
      curveMode: gl.getUniformLocation(quad.program, 'u_curveMode'),
      waveTex: gl.getUniformLocation(quad.program, 'u_waveTex'),
    };
    gl.uniform1i(uniforms.waveTex, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    this.gl = gl;
    this.program = quad.program;
    this.vertexShader = quad.vertexShader;
    this.fragmentShader = quad.fragmentShader;
    this.positionBuffer = quad.buffer;
    this.waveTexture = waveTexture;
    this.uniforms = uniforms;
    return true;
  }

  resize(logicalWidth: number, logicalHeight: number, devicePixelRatio = 1): void {
    if (!this.gl || this.disposed || isWebglContextLost(this.gl)) return;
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
    if (!gl || !uniforms || this.disposed || isWebglContextLost(gl)) return;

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
    if (this.program && this.positionBuffer) {
      disposeQuadWebglProgram({
        gl,
        program: this.program,
        buffer: this.positionBuffer,
        vertexShader: this.vertexShader,
        fragmentShader: this.fragmentShader,
      });
    } else {
      if (this.positionBuffer) gl.deleteBuffer(this.positionBuffer);
      if (this.program) gl.deleteProgram(this.program);
      if (this.vertexShader) gl.deleteShader(this.vertexShader);
      if (this.fragmentShader) gl.deleteShader(this.fragmentShader);
    }
    releaseWebglContext(gl);
    this.clearHandles();
    this.gl = null;
  }
}
