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

export function initOrbWebgl(canvas: HTMLCanvasElement): OrbWebglResources | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    const attrs: WebGLContextAttributes = {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    };
    gl = (canvas.getContext('webgl', attrs) ||
      canvas.getContext('experimental-webgl', attrs)) as WebGLRenderingContext | null;
  } catch {
    gl = null;
  }

  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, ORB_VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, ORB_FRAGMENT_SHADER_SRC);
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

  const posBuffer = gl.createBuffer();
  if (!posBuffer) {
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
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
    posBuffer,
    uniforms: {
      time: gl.getUniformLocation(program, 'u_time'),
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      tilt: gl.getUniformLocation(program, 'u_tilt'),
      mode: gl.getUniformLocation(program, 'u_mode'),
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
  const { gl, posBuffer, program } = res;
  gl.deleteBuffer(posBuffer);
  gl.deleteProgram(program);
}
