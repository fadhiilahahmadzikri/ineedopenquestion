export const RIBBON_VERT = `
attribute vec2 a_pos;
attribute vec2 a_uv;
attribute float a_stripeHalfW;

uniform vec2 u_resolution;
uniform float u_unit;

varying vec2 v_uv;
varying float v_stripeHalfW;

void main() {
  v_uv = a_uv;
  v_stripeHalfW = a_stripeHalfW;
  vec2 clip = (a_pos * u_unit) / (0.5 * u_resolution);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

export const RIBBON_FRAG = `
precision highp float;

varying vec2 v_uv;
varying float v_stripeHalfW;

uniform float u_time;
uniform float u_boost;
uniform float u_tailFade;
uniform float u_whiteMerge;
uniform vec3 u_pAccent1;
uniform vec3 u_pAccent2;
uniform vec3 u_pAccent3;

void main() {
  float v = v_uv.y;
  float xWorld = v_uv.x;
  float halfW = max(v_stripeHalfW, 0.02);

  float waveFreq = 19.0;
  float waveSpeed = 14.5 + u_boost * 10.5;
  float waveAmp = mix(0.0035, 0.015, smoothstep(0.04, 0.45, v)) * (1.0 - u_boost * 0.25);

  float edgeWaveL = sin(v * waveFreq - u_time * waveSpeed) * waveAmp
                  + sin(v * 34.0 - u_time * (waveSpeed * 1.45)) * (waveAmp * 0.28);
  float edgeWaveR = sin(v * waveFreq - u_time * waveSpeed + 0.62) * waveAmp
                  + sin(v * 34.0 - u_time * (waveSpeed * 1.45) + 0.95) * (waveAmp * 0.28);

  float centerShift = 0.5 * (edgeWaveL - edgeWaveR) * 0.72;
  float localHalfW = halfW + 0.5 * (edgeWaveL + edgeWaveR) * 0.65;

  float absX = abs(xWorld - centerShift);
  float au = absX / max(localHalfW, 0.015);
  float distFromEdge = absX - localHalfW;

  float headBlend = smoothstep(0.0, 0.035, v);
  float env = headBlend * u_tailFade;
  if (env <= 0.001) discard;

  vec3 cCore    = mix(vec3(0.98, 0.99, 1.0), u_pAccent1, 0.14);
  vec3 cStripe1 = u_pAccent1;
  vec3 cStripe2 = u_pAccent2;
  vec3 cStripe3 = mix(u_pAccent2, u_pAccent3, 0.55);
  vec3 cStripe4 = u_pAccent3;

  vec3 stripeCol = cCore;
  stripeCol = mix(stripeCol, cStripe1, smoothstep(0.12, 0.22, au));
  stripeCol = mix(stripeCol, cStripe2, smoothstep(0.34, 0.45, au));
  stripeCol = mix(stripeCol, cStripe3, smoothstep(0.57, 0.68, au));
  stripeCol = mix(stripeCol, cStripe4, smoothstep(0.79, 0.91, au));

  float flowRipple = sin(au * 22.0 - u_time * 5.0 + v * 12.0) * 0.5 + 0.5;
  stripeCol += mix(u_pAccent2, u_pAccent1, 0.5) * flowRipple * smoothstep(0.20, 0.85, au) * 0.24;

  float glint1 = pow(max(0.0, sin(v * 26.0 - u_time * 18.0 + au * 2.5)), 8.0) * 0.34;
  float glint2 = pow(max(0.0, sin(v * 41.0 - u_time * 24.0 - au * 3.0)), 10.0) * 0.24;
  stripeCol += mix(vec3(1.0), u_pAccent1, 0.45) * (glint1 + glint2) * (1.0 - au * 0.45);
  stripeCol += mix(vec3(1.0), u_pAccent1, 0.65) * u_boost * (1.0 - au * 0.55) * 0.42;

  stripeCol = mix(stripeCol, vec3(0.985, 0.992, 1.0), u_whiteMerge * 0.92);

  float bodyMask = 1.0 - smoothstep(-0.004, 0.005, distFromEdge);
  float edgeLine = exp(-abs(distFromEdge - 0.002) * 115.0) * 0.92;
  vec3 edgeCol = mix(vec3(1.0), u_pAccent1, 0.72);
  float outerGlow = exp(-max(distFromEdge, 0.0) * 26.0) * 0.54;
  vec3 glowCol = mix(u_pAccent2, u_pAccent3, smoothstep(0.0, 0.055, distFromEdge));

  float finalAlpha = clamp((bodyMask * 0.96 + edgeLine * 0.72 + outerGlow * 0.48) * env, 0.0, 1.0);
  vec3 finalRgb = (stripeCol * bodyMask * 0.96 + edgeCol * edgeLine * 0.95 + glowCol * outerGlow) * env;

  gl_FragColor = vec4(finalRgb, finalAlpha);
}
`;

export const PARTICLE_VERT = `
attribute vec2 a_pos;
attribute float a_size;
attribute float a_alpha;
attribute float a_kind;
attribute vec3 a_color;

uniform vec2 u_resolution;
uniform float u_unit;

varying float v_alpha;
varying float v_kind;
varying vec3 v_color;

void main() {
  v_alpha = a_alpha;
  v_kind = a_kind;
  v_color = a_color;
  vec2 clip = (a_pos * u_unit) / (0.5 * u_resolution);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = clamp(a_size * u_unit, 2.0, 68.0);
}
`;

export const PARTICLE_FRAG = `
precision highp float;

varying float v_alpha;
varying float v_kind;
varying vec3 v_color;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float shape = 0.0;
  float glow = 0.0;
  vec3 chromaTint = vec3(1.0);

  if (v_kind < 0.5) {
    float r = length(uv);
    shape = 1.0 - smoothstep(0.20, 0.58, r);
    glow = exp(-r * 3.2) * 0.78;
  } else if (v_kind < 1.5) {
    vec2 a = abs(uv);
    float star = max(
      (1.0 - smoothstep(0.0, 0.16, a.x)) * (1.0 - smoothstep(0.0, 0.96, a.y)),
      (1.0 - smoothstep(0.0, 0.16, a.y)) * (1.0 - smoothstep(0.0, 0.96, a.x))
    );
    float core = 1.0 - smoothstep(0.0, 0.32, length(uv));
    shape = clamp(star + core * 0.88, 0.0, 1.0);
    glow = exp(-length(uv) * 2.8) * 0.62;
    chromaTint = vec3(
      1.0 + smoothstep(0.15, 0.85, -uv.x) * 0.35,
      1.0,
      1.0 + smoothstep(0.15, 0.85, uv.x) * 0.35
    );
  } else {
    float d = length(vec2(uv.x * 4.0, uv.y * 0.88));
    shape = 1.0 - smoothstep(0.14, 0.65, d);
    glow = exp(-d * 2.5) * 0.72;
  }

  float a = clamp((shape * 0.92 + glow * 0.48) * v_alpha, 0.0, 1.0);
  if (a < 0.004) discard;
  vec3 rgb = (v_color * chromaTint * (shape + glow) + vec3(0.96, 0.99, 1.0) * shape * 0.36) * v_alpha;
  gl_FragColor = vec4(rgb, a);
}
`;
