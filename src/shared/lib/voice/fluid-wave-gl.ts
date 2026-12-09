const VERTEX_SHADER_SOURCE = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `
precision mediump float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_energy;

float harmonicWave(float x, float t, float baseY, float amp, float f1, float f2, float ph) {
  float s1 = sin(x * f1 + t * 0.68 + ph);
  float s2 = sin(x * f2 - t * 0.48 + ph * 1.65);
  float s3 = cos(x * (f1 + f2) * 0.52 + t * 0.31 - ph * 0.85);
  float combined = 0.5 + 0.5 * (0.52 * s1 + 0.32 * s2 + 0.16 * s3);
  return baseY + combined * amp;
}

vec4 blendOver(vec4 bottom, vec4 top) {
  float outA = top.a + bottom.a * (1.0 - top.a);
  if (outA <= 0.0001) return vec4(0.0);
  vec3 outRgb = (top.rgb * top.a + bottom.rgb * bottom.a * (1.0 - top.a)) / outA;
  return vec4(outRgb, outA);
}

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  float x = uv.x;
  float y = uv.y;
  float t = u_time;
  float e = clamp(u_energy, 0.0, 1.0);

  float wDeep = harmonicWave(x, t * 0.85, 0.24, 0.36 + e * 0.10, 4.4, 7.6, 1.8);
  float mDeep = smoothstep(wDeep + 0.17, wDeep - 0.19, y);
  vec3 colDeep = mix(vec3(0.063, 0.110, 0.502), vec3(0.369, 0.447, 1.0), clamp(y / max(wDeep, 0.01), 0.0, 1.0));
  vec4 acc = vec4(colDeep, mDeep * (0.52 + e * 0.08));

  float mistPulse = 0.5 + 0.5 * sin(x * 5.2 - t * 0.55 + y * 3.1) * cos(x * 3.1 + t * 0.42);
  float mistBand = exp(-pow((y - (wDeep - 0.05)) / 0.19, 2.0));
  vec4 mistLayer = vec4(vec3(0.36, 0.66, 1.0), mistBand * mistPulse * (0.18 + e * 0.14));
  acc = blendOver(acc, mistLayer);

  float wBack = harmonicWave(x, t * 0.96, 0.19, 0.33 + e * 0.11, 5.2, 8.9, 1.1);
  float mBack = smoothstep(wBack + 0.10, wBack - 0.11, y);
  float depthBack = clamp(y / max(wBack + 0.05, 0.01), 0.0, 1.0);
  vec3 colBack = mix(vec3(0.102, 0.180, 0.910), vec3(0.510, 0.776, 1.0), pow(depthBack, 1.35));
  acc = blendOver(acc, vec4(colBack, mBack * (0.60 + e * 0.08)));

  float wMid = harmonicWave(x, t * 1.08, 0.14, 0.29 + e * 0.12, 6.1, 10.4, 0.35);
  float mMid = smoothstep(wMid + 0.055, wMid - 0.065, y);
  float rimMid = exp(-pow((y - wMid) / 0.052, 2.0));
  vec3 colMid = mix(vec3(0.149, 0.325, 0.961), vec3(0.667, 0.918, 1.0), clamp(rimMid * 1.25 + depthBack * 0.35, 0.0, 1.0));
  acc = blendOver(acc, vec4(colMid, mMid * (0.72 + e * 0.08)));

  float wFront = harmonicWave(x, t * 1.18, 0.09, 0.22 + e * 0.10, 7.0, 12.2, 2.4);
  float mFront = smoothstep(wFront + 0.032, wFront - 0.036, y);
  float rimFront = exp(-pow((y - wFront) / 0.030, 2.0));
  vec3 colFront = mix(vec3(0.259, 0.565, 1.0), vec3(0.878, 0.992, 1.0), rimFront);
  acc = blendOver(acc, vec4(colFront, mFront * 0.58));

  float edgeFadeTop = smoothstep(0.96, 0.62, y);
  float alpha = acc.a * edgeFadeTop;
  gl_FragColor = vec4(acc.rgb * alpha, alpha);
}
`;

export interface FluidWaveGpuController {
  resize: (widthPx: number, heightPx: number) => void;
  render: (timeSeconds: number, energy?: number) => void;
  dispose: () => void;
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
 * Creates a lightweight hardware-accelerated WebGL fragment shader renderer
 * for the cobalt-to-cyan fluid wave hero backdrop with zero CPU blur passes.
 */
export function createFluidWaveGpuController(
  canvas: HTMLCanvasElement,
): FluidWaveGpuController | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl =
      (canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        powerPreference: 'default',
      }) as WebGLRenderingContext | null) ??
      (canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        powerPreference: 'default',
      }) as WebGLRenderingContext | null);
  } catch {
    return null;
  }
  if (!gl) return null;

  const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);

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

  const posLoc = gl.getAttribLocation(program, 'a_position');
  const resLoc = gl.getUniformLocation(program, 'u_resolution');
  const timeLoc = gl.getUniformLocation(program, 'u_time');
  const energyLoc = gl.getUniformLocation(program, 'u_energy');

  gl.useProgram(program);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let viewportW = canvas.width || 1;
  let viewportH = canvas.height || 1;

  return {
    resize(widthPx, heightPx) {
      viewportW = Math.max(1, Math.round(widthPx));
      viewportH = Math.max(1, Math.round(heightPx));
      if (canvas.width !== viewportW || canvas.height !== viewportH) {
        canvas.width = viewportW;
        canvas.height = viewportH;
      }
      gl.viewport(0, 0, viewportW, viewportH);
    },
    render(timeSeconds, energy = 0) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      if (resLoc) gl.uniform2f(resLoc, viewportW, viewportH);
      if (timeLoc) gl.uniform1f(timeLoc, timeSeconds);
      if (energyLoc) gl.uniform1f(energyLoc, energy);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
