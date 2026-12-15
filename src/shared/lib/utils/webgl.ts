export type WebglContextId = 'webgl2' | 'webgl' | 'experimental-webgl';

export interface CompiledWebglProgram {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  vertexShader: WebGLShader | null;
  fragmentShader: WebGLShader | null;
}

export interface WebglQuadResources extends CompiledWebglProgram {
  buffer: WebGLBuffer;
}

export interface CompileWebglProgramOptions {
  vertexSource: string;
  fragmentSource: string;
  deleteShadersAfterLink?: boolean;
}

export interface CreateQuadWebglProgramOptions extends CompileWebglProgramOptions {
  positionAttribute: string;
}

export interface WebglContextLifecycleHandlers {
  onLost: (event: Event) => void;
  onRestored?: (event: Event) => void;
}

const FULLSCREEN_QUAD_VERTICES = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);

export function isWebglContextLost(gl: WebGLRenderingContext | null | undefined): boolean {
  return Boolean(gl && typeof gl.isContextLost === 'function' && gl.isContextLost());
}

/**
 * Probes candidate WebGL context identifiers in order and ignores already-lost contexts.
 */
export function acquireWebglContext(
  canvas: HTMLCanvasElement,
  contextIds: readonly WebglContextId[],
  attrs: WebGLContextAttributes,
): WebGLRenderingContext | null {
  for (const contextId of contextIds) {
    try {
      const ctx = canvas.getContext(contextId, attrs) as WebGLRenderingContext | null;
      if (ctx && !isWebglContextLost(ctx)) {
        return ctx;
      }
    } catch {
      // Probe remaining context identifiers when a backend rejects the requested version.
    }
  }
  return null;
}

function compileWebglShader(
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
 * Compiles vertex/fragment shaders and links a reusable WebGL program without allocating
 * any vertex buffer so multi-attribute pipelines and strip quads share one compiler.
 */
export function compileWebglProgram(
  gl: WebGLRenderingContext,
  { vertexSource, fragmentSource, deleteShadersAfterLink = true }: CompileWebglProgramOptions,
): CompiledWebglProgram | null {
  const vertexShader = compileWebglShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileWebglShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);

  let retainedVertexShader: WebGLShader | null = vertexShader;
  let retainedFragmentShader: WebGLShader | null = fragmentShader;
  if (deleteShadersAfterLink) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    retainedVertexShader = null;
    retainedFragmentShader = null;
  }

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (retainedVertexShader) gl.deleteShader(retainedVertexShader);
    if (retainedFragmentShader) gl.deleteShader(retainedFragmentShader);
    gl.deleteProgram(program);
    return null;
  }

  return {
    gl,
    program,
    vertexShader: retainedVertexShader,
    fragmentShader: retainedFragmentShader,
  };
}

export function disposeWebglProgram(
  resources: Pick<CompiledWebglProgram, 'gl' | 'program' | 'vertexShader' | 'fragmentShader'>,
): void {
  const { gl, program, vertexShader, fragmentShader } = resources;
  gl.deleteProgram(program);
  if (vertexShader) gl.deleteShader(vertexShader);
  if (fragmentShader) gl.deleteShader(fragmentShader);
}

/**
 * Compiles vertex/fragment shaders, links the WebGL program, and binds a static
 * fullscreen quad vertex buffer to `positionAttribute`.
 */
export function createQuadWebglProgram(
  gl: WebGLRenderingContext,
  {
    vertexSource,
    fragmentSource,
    positionAttribute,
    deleteShadersAfterLink = true,
  }: CreateQuadWebglProgramOptions,
): WebglQuadResources | null {
  const compiled = compileWebglProgram(gl, {
    vertexSource,
    fragmentSource,
    deleteShadersAfterLink,
  });
  if (!compiled) return null;

  const buffer = gl.createBuffer();
  if (!buffer) {
    disposeWebglProgram(compiled);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_QUAD_VERTICES, gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(compiled.program, positionAttribute);
  gl.useProgram(compiled.program);
  if (posLoc >= 0) {
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
  }

  return {
    ...compiled,
    buffer,
  };
}

export function disposeQuadWebglProgram(
  resources: Pick<
    WebglQuadResources,
    'gl' | 'program' | 'buffer' | 'vertexShader' | 'fragmentShader'
  >,
): void {
  resources.gl.deleteBuffer(resources.buffer);
  disposeWebglProgram(resources);
}

/**
 * Attaches paired `webglcontextlost` (with `preventDefault()` to allow browser recovery)
 * and `webglcontextrestored` listeners on a canvas and returns an idempotent unbinder.
 */
export function bindWebglContextLifecycle(
  canvas: HTMLCanvasElement,
  handlers: WebglContextLifecycleHandlers,
): () => void {
  const handleLost = (event: Event) => {
    event.preventDefault();
    handlers.onLost(event);
  };
  canvas.addEventListener('webglcontextlost', handleLost);
  if (handlers.onRestored) {
    canvas.addEventListener('webglcontextrestored', handlers.onRestored);
  }
  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost);
    if (handlers.onRestored) {
      canvas.removeEventListener('webglcontextrestored', handlers.onRestored);
    }
  };
}
